#!/usr/bin/env python3
"""Size a review loop, keep its record and decide when it ends.

The agent runs the audits and rewrites. This script picks the review size,
refuses audits it cannot tie to the current text or to a new auditor, reruns
the lint, compares facts with the round-0 source, and states the verdict, so a
loop cannot end on the writer's own say-so.
Exit codes: 0 CLEAN or a printed plan, 1 CONTINUE, 2 could not record,
3 stopped without CLEAN.

Sizes. `plan` counts the prose words, leaving out fenced code and front
matter, and picks S under 300 words, M under 1,500, L under 5,000 and XL
from 5,000. Each of these moves the size one step, and the moves add up:
audience "reply" down and "reused" up, --public up, appetite "quick" down
and "thorough" up. The size sets the default round cap (S runs no loop, M 2,
L 3, XL 3) and what one round must hold: at M a general audit, at L a
general and a targeted audit, at XL general audits whose line ranges cover
the whole text plus a targeted audit. A cap above the size's needs the
owner's approval, which the state records.

Sections. At XL the text is split before a heading near every 4,000 words,
within half that distance either way. With no heading in that window, the
split falls before a paragraph. A heading or a paragraph inside a fenced
block never starts a section.

Token estimate, rough and taken from measured runs. Each auditor costs
AUDITOR_FIXED_TOKENS (60,000) for reading the catalogs, tool calls and its
reply, plus 1.3 tokens per word of the text it reads. At XL each general
auditor reads its own section, and the targeted auditor reads the whole
text. A round costs the sum over its auditors, and the full cap costs the
round times the cap. The estimate leaves out retries and the rewrite.

Density. At every size that runs a loop, CLEAN also requires that no one
pattern has too many weak findings across the round's audits: a pattern
fails when it has at least min_findings weak findings and more than
per_1000_words for each 1,000 words of text (defaults 3 and 3). The same
pattern and span reported by two auditors counts once.

Blind spots: the fact floor sees numbers, URLs, code spans and mid-sentence
capitalized words, not changed meaning, so an auditor still compares the
claims. Auditor names, kinds and line ranges are self-reported, so the
script can catch a reused name or an uncovered line range but cannot prove
that a new name means an agent with no context, or that an auditor read the
lines it reported.
"""
import argparse
import hashlib
import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tell_lint  # noqa: E402

HERE = Path(__file__).resolve().parent
FAMILIES_PATH = HERE / "review_families.json"
RECURRENCE_LIMIT = 3
SIZES = ("S", "M", "L", "XL")
WORD_LIMITS = (300, 1500, 5000)
CAPS = {"S": 0, "M": 2, "L": 3, "XL": 3}
# About 4,000 words per XL section, so an 11,000-word page gets 3 general
# auditors. Each auditor pays the fixed cost below, so fewer, larger
# sections cost less.
SECTION_WORDS = 4000
TOKENS_PER_WORD = 1.3
# Measured 2026-12: an auditor that read the three catalogs and the whole
# 11,000-word good-patterns.md used 95,000 to 100,000 subagent tokens across
# six rounds, and a targeted read of the same page about 68,000. Take away
# 1.3 tokens a word for the page and about 60,000 is left for catalog
# reading, tool calls and output, whatever the size of the text.
AUDITOR_FIXED_TOKENS = 60000
DENSITY = {"per_1000_words": 3, "min_findings": 3}
KINDS = ("general", "targeted")
MOVES = {
    "audience": {"reply": -1, "others": 0, "reused": 1},
    "appetite": {"quick": -1, "standard": 0, "thorough": 1},
}


class LoopError(Exception):
    """The round could not be recorded."""


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def word_count(text, plain=False):
    """Prose words: fenced code, front matter and URLs left out."""
    return len(re.findall(r"\S+", tell_lint.mask(text, plain, spans=False)))


def choose_size(words, audience="others", public=False, appetite="standard"):
    """The review size and the reasons for it."""
    base = sum(words >= limit for limit in WORD_LIMITS)
    reasons = ["%s words: %s by length" % (format(words, ","), SIZES[base])]
    moves = [("audience %s" % audience, MOVES["audience"][audience]),
             ("public or under the owner's name", 1 if public else 0),
             ("appetite %s" % appetite, MOVES["appetite"][appetite])]
    step = 0
    for reason, move in moves:
        if move:
            reasons.append("%s: one size %s" % (reason, "up" if move > 0 else "down"))
            step += move
    size = SIZES[min(max(base + step, 0), len(SIZES) - 1)]
    if not 0 <= base + step < len(SIZES):
        reasons.append("%s is the %s size" % (size, "largest" if step > 0 else "smallest"))
    return size, reasons


def fenced_lines(lines):
    """Index of every line inside a fenced block, fence lines included."""
    inside, marker = set(), None
    for number, line in enumerate(lines):
        opening = re.match(r"(```|~~~)", line)
        if marker is None and opening:
            marker = opening.group(1)
            inside.add(number)
        elif marker is not None:
            inside.add(number)
            if line.startswith(marker) and not line[len(marker):].strip():
                marker = None
    return inside


def split_sections(text, plain=False, target=SECTION_WORDS):
    """Line ranges [start, end], counted from 1, for the XL general audits."""
    lines = text.splitlines()
    masked = tell_lint.mask(text, plain, spans=False).splitlines()
    fenced = fenced_lines(lines)
    before = [0]
    for line in masked:
        before.append(before[-1] + len(line.split()))
    headings = [n for n in range(1, len(lines))
                if n not in fenced and re.match(r"#{1,6}\s", lines[n])]
    paragraphs = [n for n in range(1, len(lines)) if n not in fenced
                  and n - 1 not in fenced and not lines[n - 1].strip()
                  and lines[n].strip()]
    sections, start = [], 0
    while before[-1] - before[start] > target * 1.5:
        def nearest(candidates):
            window = [n for n in candidates if n > start
                      and target / 2 <= before[n] - before[start] <= target * 1.5]
            return min(window, key=lambda n: abs(before[n] - before[start] - target),
                       default=None)
        cut = nearest(headings)
        if cut is None:
            cut = nearest(paragraphs)
        if cut is None:
            break
        sections.append([start + 1, cut])
        start = cut
    sections.append([start + 1, len(lines)])
    return sections


def load_families(path=FAMILIES_PATH):
    try:
        families = json.loads(Path(path).read_text(encoding="utf-8"))["families"]
    except (OSError, ValueError, KeyError, TypeError) as error:
        raise LoopError("cannot read the review families in %s: %s" % (path, error))
    if not families or not all(f.get("id") and f.get("tells") and f.get("checklist")
                                for f in families):
        raise LoopError("each review family needs id, tells and checklist")
    return families


def tokens(words_read):
    """One auditor's rough cost: the fixed cost plus the text it reads."""
    return AUDITOR_FIXED_TOKENS + round(TOKENS_PER_WORD * words_read)


def plan(text, audience="others", public=False, appetite="standard", plain=False):
    words = word_count(text, plain)
    size, reasons = choose_size(words, audience, public, appetite)
    families = load_families()
    sections = split_sections(text, plain) if size == "XL" else []
    lines = text.splitlines()
    if size == "S":
        costs = []
    elif size == "M":
        costs = [tokens(words)]
    elif size == "L":
        costs = [tokens(words), tokens(words)]
    else:
        costs = [tokens(word_count("\n".join(lines[start - 1:end]), plain))
                 for start, end in sections] + [tokens(words)]
    return {"words": words, "size": size, "reasons": reasons, "cap": CAPS[size],
            "sections": sections, "families": [f["id"] for f in families],
            "family_tells": {f["id"]: f["tells"] for f in families},
            "auditors": len(costs), "tokens_per_round": sum(costs),
            "tokens_full_cap": sum(costs) * CAPS[size]}


def new_state(source, max_rounds=None, keep=(), plain=False, size="M",
              owner_approved=False):
    if size not in SIZES:
        raise LoopError("unknown size %s" % size)
    if size == "S":
        raise LoopError("size S takes no loop: run the lint and audit the text yourself")
    cap = CAPS[size]
    max_rounds = cap if max_rounds is None else max_rounds
    if max_rounds < 1:
        raise LoopError("the round cap must be at least 1")
    cap_raised = None
    if max_rounds > cap:
        if not owner_approved:
            raise LoopError("a cap of %d rounds is above size %s's cap of %d and needs "
                            "the owner's approval (--owner-approved)"
                            % (max_rounds, size, cap))
        cap_raised = {"from": cap, "to": max_rounds, "owner_approved": True}
    return {"source": source, "size": size, "cap": cap, "max_rounds": max_rounds,
            "cap_raised": cap_raised,
            "sections": split_sections(source, plain) if size == "XL" else [],
            "families": [f["id"] for f in load_families()],
            "density": dict(DENSITY), "keep": list(keep), "plain": plain,
            "rounds": [], "ended": None}


def facts(text):
    urls = [u.rstrip(".,;:") for u in re.findall(r"\bhttps?://[^\s)>\]]+", text)]
    code = re.findall(r"`[^`\n]+`", text)
    rest = re.sub(r"\bhttps?://[^\s)>\]]+|`[^`\n]+`", " ", text)
    numbers = re.findall(r"(?<![\w.])\d(?:[\d,.]*\d)?(?!\w)", rest)
    names = re.findall(r"(?<=[a-z,;:] )[A-Z][A-Za-z0-9]+(?!\w)", rest)
    return list(dict.fromkeys(urls + code + numbers + names))


def fact_floor(source, text):
    """Items in the source that no longer appear in the text."""
    return [item for item in facts(source)
            if not re.search(r"(?<!\w)" + re.escape(item) + r"(?!\w)", text)]


def locate(text, span):
    """Where a span starts, ignoring line wraps. An auditor quotes a sentence
    on one line even when the file wraps it."""
    pattern = r"\s+".join(re.escape(word) for word in span.split())
    match = re.search(pattern, text)
    return match.start() if match else None


def auditors_of(this_round):
    return this_round.get("auditors") or [this_round["auditor"]]


def check_audit(state, text, audit, named):
    if not isinstance(audit, dict) or not all(
            key in audit for key in ("text_sha256", "auditor", "findings")):
        raise LoopError("audit needs text_sha256, auditor and findings")
    if audit["text_sha256"] != sha(text):
        raise LoopError("audit is of another text")
    if any(audit["auditor"] in auditors_of(r) for r in state["rounds"]):
        raise LoopError("auditor %s already read this loop; use a fresh one"
                        % audit["auditor"])
    if audit["auditor"] in named:
        raise LoopError("auditor %s appears twice in this round" % audit["auditor"])
    if audit.get("kind", "general") not in KINDS:
        raise LoopError("audit kind must be general or targeted: %s" % audit["kind"])
    if "lines" in audit:
        lines = audit["lines"]
        last = len(text.splitlines())
        if not (isinstance(lines, list) and len(lines) == 2
                and all(isinstance(n, int) for n in lines)
                and 1 <= lines[0] <= lines[1] <= last):
            raise LoopError("lines must be [start, end] within the text's %d lines: %s"
                            % (last, json.dumps(lines)))
    for finding in audit["findings"]:
        if not isinstance(finding, dict):
            raise LoopError("finding must be an object: %s" % json.dumps(finding))
        if finding.get("tier") not in ("strong", "weak"):
            raise LoopError("finding has unknown tier: %s" % json.dumps(finding))
        if not finding.get("pattern") or not finding.get("span"):
            raise LoopError("finding needs span and pattern: %s" % json.dumps(finding))
        if locate(text, finding["span"]) is None:
            raise LoopError("span not in text: %s" % finding["span"])
    for loss in audit.get("accepted_losses", []):
        if not isinstance(loss, dict) or not loss.get("item") or not loss.get("reason"):
            raise LoopError("accepted loss needs item and reason: %s" % json.dumps(loss))


def uncovered(last, ranges):
    """Line ranges from 1 to last that no range covers, as text."""
    covered = set()
    for start, end in ranges:
        covered.update(range(start, end + 1))
    gaps, number = [], 1
    while number <= last:
        if number in covered:
            number += 1
            continue
        end = number
        while end + 1 <= last and end + 1 not in covered:
            end += 1
        gaps.append(str(number) if end == number else "%d-%d" % (number, end))
        number = end + 1
    return gaps


def check_round(state, text, audits):
    """What a round must hold at this size."""
    size = state.get("size", "M")
    kinds = [audit.get("kind", "general") for audit in audits]
    if "general" not in kinds:
        raise LoopError("a round needs a general audit")
    if size in ("L", "XL") and "targeted" not in kinds:
        raise LoopError("a size %s round needs a targeted audit" % size)
    if size == "XL":
        general = [a for a, kind in zip(audits, kinds) if kind == "general"]
        if any("lines" not in audit for audit in general):
            raise LoopError("at size XL each general audit needs lines [start, end]")
        gaps = uncovered(len(text.splitlines()), [a["lines"] for a in general])
        if gaps:
            raise LoopError("general audits leave lines uncovered: %s" % ", ".join(gaps))


def merge_findings(audits):
    """Every audit's findings, a pattern and span reported twice kept once,
    as strong if either report is strong."""
    merged = {}
    for audit in audits:
        for finding in audit["findings"]:
            key = (finding["pattern"], " ".join(finding["span"].split()))
            if key not in merged or finding["tier"] == "strong":
                merged[key] = finding
    return list(merged.values())


def blocking_audit(text, findings):
    """The lint's rule, applied to the auditor's findings."""
    company = {}
    for finding in findings:
        paragraph = tell_lint.paragraph_of(text, locate(text, finding["span"]))
        company.setdefault(paragraph, set()).add(finding["pattern"])
    return [f for f in findings if f["tier"] == "strong" or len(
        company[tell_lint.paragraph_of(text, locate(text, f["span"]))]) > 1]


def dense_patterns(counts, words, density):
    """Patterns with too many weak findings for the length of the text."""
    return [pattern for pattern, count in counts.items()
            if count >= density["min_findings"]
            and count > density["per_1000_words"] * words / 1000]


def decide(state, this_round):
    earlier = state["rounds"]
    if not (this_round["lint_blocking"] or this_round["audit_blocking"]
            or this_round["lost"] or this_round["dense"]):
        return "CLEAN"
    if any(r["text_sha256"] == this_round["text_sha256"] for r in earlier):
        return "STOP_OSCILLATION"
    for finding in this_round["audit_blocking"]:
        key = [finding["pattern"], finding["span"]]
        seen = sum(key in r["audit_keys"] for r in earlier) + 1
        if seen >= RECURRENCE_LIMIT:
            return "STOP_RECURRING"
    if len(earlier) + 1 >= state["max_rounds"]:
        return "STOP_CAP"
    return "CONTINUE"


def reopen(state):
    """One more round after CLEAN, against the same source and auditors. A
    stopped loop stays stopped, so this cannot be used to get past a cap."""
    if state["ended"] != "CLEAN":
        raise LoopError("only a CLEAN loop can be reopened")
    state["ended"] = None
    state["max_rounds"] = max(state["max_rounds"], len(state["rounds"]) + 1)


def record(state, text, audits, keep=None):
    """Record one round. audits is one audit, or a list of them that together
    make the round."""
    if state["ended"]:
        raise LoopError("loop already ended: %s; use reopen after CLEAN" % state["ended"])
    audits = [audits] if isinstance(audits, dict) else list(audits)
    if not audits:
        raise LoopError("a round needs at least one audit")
    named = []
    for audit in audits:
        check_audit(state, text, audit, named)
        named.append(audit["auditor"])
    check_round(state, text, audits)
    if keep is not None:
        state["keep"] = keep
    lint = tell_lint.scan(text, state["plain"], state["keep"])
    losses = [loss for audit in audits for loss in audit.get("accepted_losses", [])]
    accepted = {loss["item"] for r in state["rounds"] for loss in r["accepted_losses"]}
    accepted |= {loss["item"] for loss in losses}
    findings = merge_findings(audits)
    blocking = blocking_audit(text, findings)
    counts = dict(Counter(f["pattern"] for f in findings if f["tier"] == "weak"))
    density = state.get("density", DENSITY)
    this_round = {
        "round": len(state["rounds"]) + 1, "auditors": named,
        "audits": [{"auditor": a["auditor"], "kind": a.get("kind", "general"),
                    "lines": a.get("lines")} for a in audits],
        "text_sha256": sha(text), "findings": findings,
        "accepted_losses": losses,
        "lint_blocking": [f["rule"] for f in lint["blocking"]],
        "audit_blocking": blocking,
        "audit_keys": [[f["pattern"], f["span"]] for f in blocking],
        "pattern_counts": counts,
        "dense": dense_patterns(counts, word_count(text, state["plain"]), density),
        "lost": [item for item in fact_floor(state["source"], text)
                 if item not in accepted],
    }
    this_round["verdict"] = decide(state, this_round)
    state["rounds"].append(this_round)
    if this_round["verdict"] != "CONTINUE":
        state["ended"] = this_round["verdict"]
    return this_round


def load_json(path, label):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise LoopError("cannot read %s %s: %s" % (label, path, error))


def render(this_round, state):
    lines = ["round %d: %s" % (this_round["round"], this_round["verdict"])]
    lines += ["  lint: %s" % rule for rule in this_round["lint_blocking"]]
    lines += ["  audit: %s: %s" % (f["pattern"], f["span"])
              for f in this_round["audit_blocking"]]
    lines += ["  lost from source: %s" % item for item in this_round["lost"]]
    lines += ["  weak %s: %d" % item for item in sorted(this_round["pattern_counts"].items())]
    density = state.get("density", DENSITY)
    lines += ["  too dense: %s has %d weak findings; the limit is %s per 1,000 words, "
              "and a pattern needs at least %d to fail"
              % (pattern, this_round["pattern_counts"][pattern],
                 density["per_1000_words"], density["min_findings"])
              for pattern in this_round["dense"]]
    return "\n".join(lines)


def render_plan(result):
    lines = ["size: %s" % result["size"]]
    lines += ["  %s" % reason for reason in result["reasons"]]
    if result["size"] == "S":
        lines.append("review: the lint and your own audit; dispatch no auditor "
                     "and run no loop")
        return "\n".join(lines)
    lines.append("round cap: %d (a higher cap needs the owner's OK)" % result["cap"])
    if result["size"] == "M":
        lines.append("auditors per round: 1 general, who also runs the targeted checklist")
    else:
        general = len(result["sections"]) or 1
        lines.append("auditors per round: %d general, 1 targeted" % general)
    if result["sections"]:
        lines.append("sections, one general auditor each: " + ", ".join(
            "%d-%d" % tuple(section) for section in result["sections"]))
    lines.append("targeted families: " + "; ".join(
        "%s (%s)" % (family, ", ".join(result["family_tells"][family]))
        for family in result["families"]))
    lines.append("tokens per round: about %s; for the full cap of %d rounds: about %s"
                 % (format(round(result["tokens_per_round"], -3), ","), result["cap"],
                    format(round(result["tokens_full_cap"], -3), ",")))
    lines.append("  (rough, from measured runs: %s per auditor for catalogs, tools and "
                 "output, plus %s tokens a word of text it reads)"
                 % (format(AUDITOR_FIXED_TOKENS, ","), TOKENS_PER_WORD))
    return "\n".join(lines)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)
    sizing = commands.add_parser("plan", help="choose the review size before any audit")
    sizing.add_argument("--text", required=True)
    sizing.add_argument("--audience", choices=sorted(MOVES["audience"]), default="others")
    sizing.add_argument("--public", action="store_true",
                        help="published, or under the owner's name")
    sizing.add_argument("--appetite", choices=sorted(MOVES["appetite"]),
                        default="standard")
    sizing.add_argument("--plain", action="store_true")
    init = commands.add_parser("init", help="snapshot the source before any rewrite")
    init.add_argument("--state", required=True)
    init.add_argument("--text", required=True)
    init.add_argument("--size", choices=SIZES, help="default: the plan's choice")
    init.add_argument("--max-rounds", type=int, help="default: the size's cap")
    init.add_argument("--owner-approved", action="store_true",
                      help="the owner approved a cap above the size's")
    init.add_argument("--keep")
    init.add_argument("--plain", action="store_true")
    step = commands.add_parser("record", help="record one round and print the verdict")
    step.add_argument("--state", required=True)
    step.add_argument("--text", required=True)
    step.add_argument("--audit", required=True, action="append",
                      help="an audit file; repeat it for each audit in the round")
    step.add_argument("--keep", help="the user's reviewed keep list, replacing any earlier one")
    again = commands.add_parser("reopen", help="allow one more round after CLEAN")
    again.add_argument("--state", required=True)
    args = parser.parse_args(argv)
    try:
        if args.command == "reopen":
            state = load_json(args.state, "state")
            reopen(state)
            Path(args.state).write_text(json.dumps(state, indent=2), encoding="utf-8")
            print("loop reopened at round %d" % (len(state["rounds"]) + 1))
            return 0
        text = tell_lint.read_text(args.text)
        if args.command == "plan":
            print(render_plan(plan(text, args.audience, args.public, args.appetite,
                                   args.plain)))
            return 0
        if args.command == "init":
            if Path(args.state).exists():
                raise LoopError("state already exists: %s" % args.state)
            size = args.size
            if size is None:
                size = plan(text, plain=args.plain)["size"]
                if size == "S":
                    print("the plan chose S, which runs no loop; this loop runs at M")
                    size = "M"
            state = new_state(text, args.max_rounds, tell_lint.read_keep(args.keep),
                              args.plain, size, args.owner_approved)
            Path(args.state).write_text(json.dumps(state, indent=2), encoding="utf-8")
            print("loop started at size %s, cap %d; text sha256 %s"
                  % (size, state["max_rounds"], sha(text)))
            return 0
        state = load_json(args.state, "state")
        keep = tell_lint.read_keep(args.keep) if args.keep else None
        audits = [load_json(path, "audit") for path in args.audit]
        this_round = record(state, text, audits, keep)
        Path(args.state).write_text(json.dumps(state, indent=2), encoding="utf-8")
    except (LoopError, tell_lint.LintError) as error:
        print("clean_loop: %s" % error, file=sys.stderr)
        return 2
    print(render(this_round, state))
    verdict = this_round["verdict"]
    return 0 if verdict == "CLEAN" else 1 if verdict == "CONTINUE" else 3


if __name__ == "__main__":
    sys.exit(main())
