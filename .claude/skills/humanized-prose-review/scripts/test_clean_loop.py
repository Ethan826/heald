"""Tests for clean_loop.py: the review size and the decision that ends a loop.

Run from the skill folder: python3 -m unittest discover -s scripts
CLEAN_LOOP_PATH swaps in another copy of the script, which is how the mutant
test works.
"""
import hashlib
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
SKILL = HERE.parent
SCRIPT = Path(os.environ.get("CLEAN_LOOP_PATH", HERE / "clean_loop.py"))
sys.path.insert(0, str(SCRIPT.parent))


def load_script():
    spec = importlib.util.spec_from_file_location("clean_loop", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    sys.modules["clean_loop"] = module
    spec.loader.exec_module(module)
    return module


loop = load_script()

SOURCE = "The cache held 120 rows in 2024. See `cache.py` and Redis for details.\n"
CLEAN = "The cache held 120 rows in 2024. See `cache.py` and Redis for the details.\n"


def sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def audit(text, auditor, findings=(), **extra):
    return {"text_sha256": sha(text), "auditor": auditor,
            "findings": list(findings), **extra}


def finding(span, pattern="§1", tier="strong"):
    return {"span": span, "pattern": pattern, "tier": tier, "why": "reason"}


class Decide(unittest.TestCase):
    def setUp(self):
        self.state = loop.new_state(SOURCE, max_rounds=3, owner_approved=True)

    def test_empty_audit_of_a_lint_clean_text_is_clean(self):
        self.assertEqual(loop.record(self.state, CLEAN, audit(CLEAN, "a1"))["verdict"],
                         "CLEAN")

    def test_a_strong_finding_continues(self):
        round_ = loop.record(self.state, CLEAN,
                             audit(CLEAN, "a1", [finding("The cache held")]))
        self.assertEqual(round_["verdict"], "CONTINUE")

    def test_one_weak_finding_does_not_stop_clean(self):
        round_ = loop.record(self.state, CLEAN, audit(
            CLEAN, "a1", [finding("The cache held", "§9", "weak")]))
        self.assertEqual(round_["verdict"], "CLEAN")

    def test_two_distinct_weak_findings_in_a_paragraph_continue(self):
        round_ = loop.record(self.state, CLEAN, audit(CLEAN, "a1", [
            finding("The cache held", "§9", "weak"),
            finding("See `cache.py`", "§11", "weak")]))
        self.assertEqual(round_["verdict"], "CONTINUE")

    def test_lint_blocking_prevents_clean_even_if_the_auditor_saw_nothing(self):
        text = SOURCE + "\nLet's dive in to the rest.\n"
        round_ = loop.record(self.state, text, audit(text, "a1"))
        self.assertEqual(round_["verdict"], "CONTINUE")
        self.assertEqual(round_["lint_blocking"], ["staged-opener"])

    def test_lost_number_prevents_clean(self):
        text = "The cache held rows in 2024. See `cache.py` and Redis for details.\n"
        round_ = loop.record(self.state, text, audit(text, "a1"))
        self.assertEqual(round_["verdict"], "CONTINUE")
        self.assertEqual(round_["lost"], ["120"])

    def test_lost_code_url_and_name_are_all_caught(self):
        source = "We use `alpha` with Redis at https://example.com/x today.\n"
        lost = loop.fact_floor(source, "We use it there today.\n")
        self.assertEqual(sorted(lost),
                         ["Redis", "`alpha`", "https://example.com/x"])

    def test_an_identifier_is_not_cut_into_a_false_name(self):
        source = "Pass the folder HUMAN_DIR here.\n"
        self.assertEqual(loop.fact_floor(source, source), [])

    def test_sentence_initial_word_is_not_a_name(self):
        self.assertEqual(loop.fact_floor("The cache works.\n", "A cache works.\n"), [])

    def test_accepted_loss_with_a_reason_clears_the_floor(self):
        text = "The cache held rows in 2024. See `cache.py` and Redis for details.\n"
        round_ = loop.record(self.state, text, audit(
            text, "a1", accepted_losses=[{"item": "120", "reason": "owner cut it"}]))
        self.assertEqual(round_["verdict"], "CLEAN")

    def test_accepted_loss_without_a_reason_is_rejected(self):
        text = "The cache held rows in 2024. See `cache.py` and Redis for details.\n"
        with self.assertRaisesRegex(loop.LoopError, "needs item and reason"):
            loop.record(self.state, text,
                        audit(text, "a1", accepted_losses=[{"item": "120"}]))

    def test_facts_are_compared_with_the_source_not_the_last_round(self):
        first = "The cache held rows in 2024. See `cache.py` and Redis for details.\n"
        loop.record(self.state, first, audit(first, "a1", [finding("The cache")]))
        second = first.replace("for details", "for more")
        round_ = loop.record(self.state, second, audit(second, "a2"))
        self.assertEqual(round_["lost"], ["120"])


class Honesty(unittest.TestCase):
    """An audit is rejected unless it can be tied to this text and a new reader."""

    def setUp(self):
        self.state = loop.new_state(SOURCE, max_rounds=5, owner_approved=True)

    def test_audit_of_a_different_text_is_rejected(self):
        with self.assertRaisesRegex(loop.LoopError, "audit is of another text"):
            loop.record(self.state, CLEAN, audit(SOURCE, "a1"))

    def test_reused_auditor_is_rejected(self):
        loop.record(self.state, CLEAN, audit(CLEAN, "a1", [finding("The cache")]))
        text = CLEAN.replace("the details", "more details")
        with self.assertRaisesRegex(loop.LoopError, "auditor a1 already"):
            loop.record(self.state, text, audit(text, "a1"))

    def test_span_not_in_the_text_is_rejected(self):
        with self.assertRaisesRegex(loop.LoopError, "span not in text"):
            loop.record(self.state, CLEAN, audit(CLEAN, "a1", [finding("nowhere")]))

    def test_span_across_a_line_wrap_is_found(self):
        text = "The cache held 120 rows in\n2024. See `cache.py` and Redis for details.\n"
        round_ = loop.record(self.state, text, audit(
            text, "a1", [finding("rows in 2024. See")]))
        self.assertEqual(round_["verdict"], "CONTINUE")

    def test_unknown_tier_is_rejected(self):
        with self.assertRaisesRegex(loop.LoopError, "tier"):
            loop.record(self.state, CLEAN,
                        audit(CLEAN, "a1", [finding("The cache", "§1", "medium")]))

    def test_missing_fields_are_rejected(self):
        with self.assertRaisesRegex(loop.LoopError, "audit needs"):
            loop.record(self.state, CLEAN, {"auditor": "a1"})


class Stopping(unittest.TestCase):
    def test_round_cap_stops_with_findings_open(self):
        state = loop.new_state(SOURCE, max_rounds=2)
        texts = [CLEAN, CLEAN.replace("the details", "more details")]
        loop.record(state, texts[0], audit(texts[0], "a1", [finding("The cache")]))
        round_ = loop.record(state, texts[1], audit(texts[1], "a2", [finding("See")]))
        self.assertEqual(round_["verdict"], "STOP_CAP")

    def test_clean_on_the_last_round_is_still_clean(self):
        state = loop.new_state(SOURCE, max_rounds=1)
        self.assertEqual(loop.record(state, CLEAN, audit(CLEAN, "a1"))["verdict"], "CLEAN")

    def test_no_rounds_after_a_final_verdict(self):
        state = loop.new_state(SOURCE, max_rounds=3, owner_approved=True)
        loop.record(state, CLEAN, audit(CLEAN, "a1"))
        with self.assertRaisesRegex(loop.LoopError, "already ended"):
            loop.record(state, CLEAN, audit(CLEAN, "a2"))

    def test_returning_to_an_earlier_text_stops(self):
        state = loop.new_state(SOURCE, max_rounds=5, owner_approved=True)
        other = CLEAN.replace("the details", "more details")
        loop.record(state, CLEAN, audit(CLEAN, "a1", [finding("The cache")]))
        loop.record(state, other, audit(other, "a2", [finding("The cache")]))
        round_ = loop.record(state, CLEAN, audit(CLEAN, "a3", [finding("The cache")]))
        self.assertEqual(round_["verdict"], "STOP_OSCILLATION")

    def test_same_finding_in_three_rounds_stops(self):
        state = loop.new_state(SOURCE, max_rounds=9, owner_approved=True)
        texts = [CLEAN, CLEAN + "\nOne.\n", CLEAN + "\nTwo.\n"]
        verdicts = [loop.record(state, text, audit(
            text, "a%d" % n, [finding("The cache held")]))["verdict"]
            for n, text in enumerate(texts)]
        self.assertEqual(verdicts, ["CONTINUE", "CONTINUE", "STOP_RECURRING"])


class Reopen(unittest.TestCase):
    def clean_state(self):
        state = loop.new_state(SOURCE, max_rounds=1)
        loop.record(state, CLEAN, audit(CLEAN, "a1"))
        return state

    def test_a_clean_loop_takes_one_more_round_against_the_same_source(self):
        state = self.clean_state()
        loop.reopen(state)
        text = "The cache held rows in 2024. See `cache.py` and Redis for details.\n"
        round_ = loop.record(state, text, audit(text, "a2"))
        self.assertEqual(round_["round"], 2)
        self.assertEqual(round_["lost"], ["120"])

    def test_a_used_reader_is_still_refused_after_reopening(self):
        state = self.clean_state()
        loop.reopen(state)
        text = CLEAN + "\nMore.\n"
        with self.assertRaisesRegex(loop.LoopError, "auditor a1 already"):
            loop.record(state, text, audit(text, "a1"))

    def test_a_stopped_loop_cannot_be_reopened(self):
        state = loop.new_state(SOURCE, max_rounds=1)
        loop.record(state, CLEAN, audit(CLEAN, "a1", [finding("The cache")]))
        with self.assertRaisesRegex(loop.LoopError, "only a CLEAN loop"):
            loop.reopen(state)

    def test_a_running_loop_cannot_be_reopened(self):
        with self.assertRaisesRegex(loop.LoopError, "only a CLEAN loop"):
            loop.reopen(loop.new_state(SOURCE))


class Malformed(unittest.TestCase):
    def setUp(self):
        self.state = loop.new_state(SOURCE)

    def test_a_plain_string_accepted_loss_is_a_named_error(self):
        with self.assertRaisesRegex(loop.LoopError, "needs item and reason"):
            loop.record(self.state, CLEAN, audit(CLEAN, "a1", accepted_losses=["120"]))

    def test_a_plain_string_finding_is_a_named_error(self):
        with self.assertRaisesRegex(loop.LoopError, "finding"):
            loop.record(self.state, CLEAN, audit(CLEAN, "a1", ["The cache"]))


class OwnerKeep(unittest.TestCase):
    def test_record_can_take_an_owner_keep_list(self):
        text = SOURCE + "\nLet's dive in to the rest.\n"
        state = loop.new_state(SOURCE)
        keep = [{"rule": "staged-opener", "text": "Let's dive", "count": 1, "reason": "owner"}]
        round_ = loop.record(state, text, audit(text, "a1"), keep=keep)
        self.assertEqual(round_["verdict"], "CLEAN")
        self.assertEqual(state["keep"], keep)


FILLER = ("the job reads each row from the cache and writes the total to the "
          "log before the next run starts").split()


def words(count, start=0):
    """count words of plain prose, one paragraph per 40 words."""
    out, n = [], start
    while count > 0:
        size = min(40, count)
        body = [FILLER[(n + i) % len(FILLER)] for i in range(size - 1)]
        out.append(" ".join(["Step%d" % n] + body) + ".")
        count -= size
        n += 1
    return "\n\n".join(out) + "\n"


def sectioned(parts, words_per_part):
    """A document of headed parts, each about words_per_part words."""
    return "".join("## Part %d\n\n%s\n" % (n, words(words_per_part - 3, n * 100))
                   for n in range(parts))


def line_count(text):
    return len(text.splitlines())


class Sizing(unittest.TestCase):
    """Word count gives the default size; audience, risk and appetite move it."""

    def size(self, count, **modifiers):
        return loop.choose_size(count, **modifiers)[0]

    def test_each_word_count_boundary(self):
        cases = [(0, "S"), (299, "S"), (300, "M"), (1499, "M"), (1500, "L"),
                 (4999, "L"), (5000, "XL"), (40000, "XL")]
        for count, size in cases:
            with self.subTest(count=count):
                self.assertEqual(self.size(count), size)

    def test_audience_moves_the_size(self):
        self.assertEqual(self.size(1000, audience="reply"), "S")
        self.assertEqual(self.size(1000, audience="others"), "M")
        self.assertEqual(self.size(1000, audience="reused"), "L")

    def test_a_public_text_moves_one_size_up(self):
        self.assertEqual(self.size(200, public=True), "M")
        self.assertEqual(self.size(2000, public=True), "XL")

    def test_appetite_moves_one_size_down_or_up(self):
        self.assertEqual(self.size(2000, appetite="quick"), "M")
        self.assertEqual(self.size(2000, appetite="standard"), "L")
        self.assertEqual(self.size(2000, appetite="thorough"), "XL")

    def test_moves_add_up_and_stop_at_the_ends(self):
        self.assertEqual(self.size(1000, audience="reused", public=True), "XL")
        self.assertEqual(self.size(1000, audience="reply", public=True), "M")
        self.assertEqual(self.size(100, audience="reply", appetite="quick"), "S")
        self.assertEqual(self.size(9000, public=True, appetite="thorough"), "XL")

    def test_each_reason_is_given(self):
        size, reasons = loop.choose_size(1000, audience="reused", public=True)
        self.assertEqual(size, "XL")
        text = " ".join(reasons)
        for part in ("1,000 words", "reused", "public"):
            self.assertIn(part, text)
        self.assertNotIn("largest", text)
        self.assertIn("XL is the largest size",
                      " ".join(loop.choose_size(9000, public=True)[1]))

    def test_fenced_code_does_not_count_as_words(self):
        text = words(100) + "\n```\n" + "x = 1\n" * 500 + "```\n"
        self.assertEqual(loop.word_count(text), 100)


class Sections(unittest.TestCase):
    """XL splits on headings near every 4,000 words, never inside a fence."""

    def test_the_target_is_4000_words(self):
        self.assertEqual(loop.SECTION_WORDS, 4000)

    def test_sections_cover_every_line_in_order(self):
        text = sectioned(24, 500)
        sections = loop.split_sections(text)
        self.assertEqual(sections[0][0], 1)
        self.assertEqual(sections[-1][1], line_count(text))
        for before, after in zip(sections, sections[1:]):
            self.assertEqual(after[0], before[1] + 1)

    def test_each_section_starts_at_a_heading_near_the_target(self):
        text = sectioned(24, 500)
        lines = text.splitlines()
        sections = loop.split_sections(text)
        self.assertEqual(len(sections), 3)
        for start, _ in sections[1:]:
            self.assertTrue(lines[start - 1].startswith("## "), lines[start - 1])
        for start, end in sections:
            count = loop.word_count("\n".join(lines[start - 1:end]))
            self.assertLess(abs(count - 4000), 1600, (start, end, count))

    def test_up_to_one_and_a_half_targets_is_one_section(self):
        text = sectioned(11, 500)
        self.assertLessEqual(loop.word_count(text), 6000)
        self.assertEqual(loop.split_sections(text), [[1, line_count(text)]])
        self.assertEqual(len(loop.split_sections(sectioned(14, 500))), 2)

    def test_a_heading_inside_a_fence_is_not_a_cut(self):
        fence = "```\n## Not a heading\n```\n\n"
        text = ("## Top\n\n" + words(3990) + "\n" + fence + words(400, 150)
                + "\n## Real\n\n" + words(3900, 200) + "\n## End\n\n"
                + words(4000, 400))
        lines = text.splitlines()
        starts = [start for start, _ in loop.split_sections(text)]
        self.assertGreater(len(starts), 1)
        for start in starts:
            self.assertNotEqual(lines[start - 1], "## Not a heading")
            self.assertNotEqual(lines[start - 1], "```")

    def test_a_short_text_is_one_section(self):
        text = words(800)
        self.assertEqual(loop.split_sections(text), [[1, line_count(text)]])


class Families(unittest.TestCase):
    """The targeted families name real catalog entries, and R25 is one."""

    def test_seeded_families_are_present(self):
        ids = [f["id"] for f in loop.load_families()]
        for family in ("R25", "A1", "A5"):
            self.assertIn(family, ids)

    def test_every_tell_id_has_a_catalog_entry(self):
        catalogs = "".join(path.read_text(encoding="utf-8")
                           for path in (SKILL / "references").glob("*-tells.md"))
        families = loop.load_families()
        self.assertGreaterEqual(sum(len(f["tells"]) for f in families), 3)
        for family in families:
            self.assertTrue(family["checklist"].strip(), family["id"])
            for tell in family["tells"]:
                with self.subTest(tell=tell):
                    self.assertRegex(catalogs, r"(?m)^### %s\. " % re.escape(tell))


class Plan(unittest.TestCase):
    def test_plan_gives_size_cap_families_and_a_rough_estimate(self):
        result = loop.plan(words(2000))
        self.assertEqual(result["size"], "L")
        self.assertEqual(result["cap"], 3)
        self.assertEqual(result["auditors"], 2)
        self.assertIn("R25", result["families"])
        self.assertEqual(result["tokens_per_round"], 2 * (60000 + 2600))
        self.assertEqual(result["tokens_full_cap"], 3 * result["tokens_per_round"])

    def test_each_auditor_pays_the_measured_fixed_cost(self):
        self.assertEqual(loop.AUDITOR_FIXED_TOKENS, 60000)
        self.assertEqual(loop.plan(words(1000))["tokens_per_round"], 60000 + 1300)

    def test_plan_for_xl_lists_sections_and_one_auditor_each(self):
        result = loop.plan(sectioned(24, 500))
        self.assertEqual(result["size"], "XL")
        self.assertEqual(len(result["sections"]), 3)
        self.assertEqual(result["auditors"], 4)
        self.assertGreater(result["tokens_per_round"], 4 * 60000)

    def test_plan_for_s_dispatches_no_one(self):
        result = loop.plan(words(100))
        self.assertEqual((result["size"], result["cap"], result["auditors"],
                          result["tokens_per_round"]), ("S", 0, 0, 0))


class Init(unittest.TestCase):
    def test_init_records_size_cap_sections_families_and_density(self):
        text = sectioned(12, 500)
        state = loop.new_state(text, size="XL")
        self.assertEqual((state["size"], state["cap"], state["max_rounds"]),
                         ("XL", 3, 3))
        self.assertEqual(state["sections"], loop.split_sections(text))
        self.assertIn("R25", state["families"])
        self.assertEqual(state["density"], {"per_1000_words": 3, "min_findings": 3})

    def test_each_size_has_its_cap(self):
        for size, cap in (("M", 2), ("L", 3), ("XL", 3)):
            with self.subTest(size=size):
                self.assertEqual(loop.new_state(SOURCE, size=size)["max_rounds"], cap)

    def test_size_s_takes_no_loop(self):
        with self.assertRaisesRegex(loop.LoopError, "S takes no loop"):
            loop.new_state(SOURCE, size="S")

    def test_a_cap_above_the_size_needs_the_owner(self):
        with self.assertRaisesRegex(loop.LoopError, "owner"):
            loop.new_state(SOURCE, size="M", max_rounds=3)
        state = loop.new_state(SOURCE, size="M", max_rounds=3, owner_approved=True)
        self.assertEqual(state["max_rounds"], 3)
        self.assertEqual(state["cap_raised"],
                         {"from": 2, "to": 3, "owner_approved": True})

    def test_a_lower_cap_needs_no_approval(self):
        state = loop.new_state(SOURCE, size="L", max_rounds=1)
        self.assertEqual(state["max_rounds"], 1)
        self.assertIsNone(state["cap_raised"])


def general(text, auditor, findings=(), lines=None):
    extra = {"kind": "general"}
    if lines:
        extra["lines"] = list(lines)
    return audit(text, auditor, findings, **extra)


def targeted(text, auditor, findings=()):
    return audit(text, auditor, findings, kind="targeted")


class Rounds(unittest.TestCase):
    """A round can hold several audits; L and XL need a targeted one."""

    def xl(self):
        text = sectioned(12, 500)
        return text, loop.new_state(text, size="XL")

    def test_several_audits_are_recorded_as_one_round(self):
        state = loop.new_state(CLEAN, size="L")
        round_ = loop.record(state, CLEAN, [
            general(CLEAN, "g1"),
            targeted(CLEAN, "t1", [finding("The cache held", "R25")])])
        self.assertEqual(round_["round"], 1)
        self.assertEqual(round_["auditors"], ["g1", "t1"])
        self.assertEqual([f["pattern"] for f in round_["findings"]], ["R25"])
        self.assertEqual(round_["verdict"], "CONTINUE")
        self.assertEqual(len(state["rounds"]), 1)

    def test_an_l_round_without_a_targeted_audit_is_refused(self):
        state = loop.new_state(CLEAN, size="L")
        with self.assertRaisesRegex(loop.LoopError, "needs a targeted audit"):
            loop.record(state, CLEAN, [general(CLEAN, "g1")])
        self.assertEqual(state["rounds"], [])

    def test_an_xl_round_without_a_targeted_audit_is_refused(self):
        text, state = self.xl()
        audits = [general(text, "g%d" % n, lines=section)
                  for n, section in enumerate(state["sections"])]
        with self.assertRaisesRegex(loop.LoopError, "needs a targeted audit"):
            loop.record(state, text, audits)

    def test_a_round_needs_a_general_audit(self):
        state = loop.new_state(CLEAN, size="L")
        with self.assertRaisesRegex(loop.LoopError, "needs a general audit"):
            loop.record(state, CLEAN, [targeted(CLEAN, "t1")])

    def test_an_xl_round_must_cover_every_line_and_names_the_gaps(self):
        text, state = self.xl()
        last = line_count(text)
        audits = [general(text, "g1", lines=(1, 10)),
                  general(text, "g2", lines=(21, 40)),
                  general(text, "g3", lines=(46, last - 1)),
                  targeted(text, "t1")]
        with self.assertRaisesRegex(
                loop.LoopError, r"uncovered: 11-20, 41-45, %d$" % last):
            loop.record(state, text, audits)
        self.assertEqual(state["rounds"], [])

    def test_an_xl_round_that_covers_every_line_is_recorded(self):
        text, state = self.xl()
        audits = [general(text, "g%d" % n, lines=section)
                  for n, section in enumerate(state["sections"])]
        round_ = loop.record(state, text, audits + [targeted(text, "t1")])
        self.assertEqual(round_["verdict"], "CLEAN")

    def test_overlapping_ranges_that_cover_every_line_are_enough(self):
        text, state = self.xl()
        last = line_count(text)
        audits = [general(text, "g1", lines=(1, 60)),
                  general(text, "g2", lines=(40, last))]
        round_ = loop.record(state, text, audits + [targeted(text, "t1")])
        self.assertEqual(round_["verdict"], "CLEAN")

    def test_an_xl_general_audit_without_lines_is_refused(self):
        text, state = self.xl()
        with self.assertRaisesRegex(loop.LoopError, "lines"):
            loop.record(state, text, [general(text, "g1"), targeted(text, "t1")])

    def test_two_audits_by_one_auditor_in_a_round_are_refused(self):
        state = loop.new_state(CLEAN, size="L")
        with self.assertRaisesRegex(loop.LoopError, "auditor a1"):
            loop.record(state, CLEAN, [general(CLEAN, "a1"), targeted(CLEAN, "a1")])

    def test_an_unknown_kind_is_refused(self):
        state = loop.new_state(CLEAN)
        with self.assertRaisesRegex(loop.LoopError, "kind"):
            loop.record(state, CLEAN, audit(CLEAN, "a1", kind="other"))

    def test_lines_outside_the_text_are_refused(self):
        state = loop.new_state(CLEAN)
        with self.assertRaisesRegex(loop.LoopError, "lines"):
            loop.record(state, CLEAN, audit(CLEAN, "a1", lines=[1, 99]))

    def test_an_auditor_from_an_earlier_round_is_refused_in_a_merged_round(self):
        state = loop.new_state(CLEAN, size="L")
        loop.record(state, CLEAN, [general(CLEAN, "g1", [finding("The cache")]),
                                   targeted(CLEAN, "t1")])
        text = CLEAN.replace("the details", "more details")
        with self.assertRaisesRegex(loop.LoopError, "auditor t1 already"):
            loop.record(state, text, [general(text, "g2"), targeted(text, "t1")])

    def test_an_old_single_audit_m_round_is_unchanged(self):
        state = loop.new_state(SOURCE)
        self.assertEqual(state["size"], "M")
        round_ = loop.record(state, CLEAN, audit(CLEAN, "a1"))
        self.assertEqual((round_["verdict"], round_["auditors"]), ("CLEAN", ["a1"]))

    def test_a_state_from_before_sizes_still_records(self):
        state = loop.new_state(SOURCE)
        for key in ("size", "cap", "cap_raised", "sections", "families", "density"):
            del state[key]
        self.assertEqual(loop.record(state, CLEAN, audit(CLEAN, "a1"))["verdict"],
                         "CLEAN")


THREE = "Alpha runs first.\n\nBeta runs next.\n\nGamma runs last.\n"


class Density(unittest.TestCase):
    """Many weak findings of one pattern block, though each alone does not."""

    @staticmethod
    def weak(*spans, pattern="R25"):
        return [finding(span, pattern, "weak") for span in spans]

    def test_three_weak_findings_of_one_pattern_in_a_short_text_continue(self):
        state = loop.new_state(THREE)
        round_ = loop.record(state, THREE, audit(
            THREE, "a1", self.weak("Alpha runs", "Beta runs", "Gamma runs")))
        self.assertEqual(round_["audit_blocking"], [])
        self.assertEqual(round_["dense"], ["R25"])
        self.assertEqual(round_["pattern_counts"], {"R25": 3})
        self.assertEqual(round_["verdict"], "CONTINUE")

    def test_two_weak_findings_stay_clean(self):
        state = loop.new_state(THREE)
        round_ = loop.record(state, THREE, audit(
            THREE, "a1", self.weak("Alpha runs", "Beta runs")))
        self.assertEqual((round_["verdict"], round_["dense"]), ("CLEAN", []))

    def test_three_findings_of_different_patterns_stay_clean(self):
        state = loop.new_state(THREE)
        findings = (self.weak("Alpha runs", pattern="R25")
                    + self.weak("Beta runs", pattern="A1")
                    + self.weak("Gamma runs", pattern="O8"))
        round_ = loop.record(state, THREE, audit(THREE, "a1", findings))
        self.assertEqual(round_["verdict"], "CLEAN")

    def test_the_limit_scales_with_length(self):
        density = {"per_1000_words": 3, "min_findings": 3}
        self.assertEqual(loop.dense_patterns({"R25": 3}, 1000, density), [])
        self.assertEqual(loop.dense_patterns({"R25": 4}, 1000, density), ["R25"])
        self.assertEqual(loop.dense_patterns({"R25": 30}, 10000, density), [])
        self.assertEqual(loop.dense_patterns({"R25": 31}, 10000, density), ["R25"])
        self.assertEqual(loop.dense_patterns({"R25": 2}, 10, density), [])

    def test_the_stored_threshold_is_the_one_applied(self):
        state = loop.new_state(THREE)
        state["density"] = {"per_1000_words": 3, "min_findings": 4}
        round_ = loop.record(state, THREE, audit(
            THREE, "a1", self.weak("Alpha runs", "Beta runs", "Gamma runs")))
        self.assertEqual(round_["verdict"], "CLEAN")

    def test_the_same_span_from_two_auditors_counts_once(self):
        state = loop.new_state(THREE, size="L")
        spans = ("Alpha runs", "Beta runs")
        round_ = loop.record(state, THREE, [
            general(THREE, "g1", self.weak(*spans)),
            targeted(THREE, "t1", self.weak(*spans))])
        self.assertEqual(round_["pattern_counts"], {"R25": 2})
        self.assertEqual(round_["verdict"], "CLEAN")

    def test_the_verdict_output_lists_counts_and_the_dense_pattern(self):
        state = loop.new_state(THREE)
        round_ = loop.record(state, THREE, audit(
            THREE, "a1", self.weak("Alpha runs", "Beta runs", "Gamma runs")))
        printed = loop.render(round_, state)
        self.assertIn("weak R25: 3", printed)
        self.assertIn("too dense: R25", printed)


class RoundRuleMutant(unittest.TestCase):
    """A copy of the script without one of the round rules must fail this
    suite: the targeted-audit requirement, the XL coverage check, and the
    density rule with each of its parts."""

    MUTANTS = [
        ("no targeted audit needed",
         'if size in ("L", "XL") and "targeted" not in kinds:', "if False:"),
        ("no general audit needed", 'if "general" not in kinds:', "if False:"),
        ("XL general audits need no lines",
         'if any("lines" not in audit for audit in general):', "if False:"),
        ("uncovered lines pass", "if gaps:", "if False:"),
        ("density ignored",
         'or this_round["lost"] or this_round["dense"]):', 'or this_round["lost"]):'),
        ("density limit ignores length",
         'and count > density["per_1000_words"] * words / 1000]', "]"),
        ("density needs no minimum count",
         'if count >= density["min_findings"]', "if True"),
        ("a repeated span counts twice",
         'key = (finding["pattern"], " ".join(finding["span"].split()))',
         'key = id(finding)'),
    ]

    @unittest.skipIf("CLEAN_LOOP_PATH" in os.environ, "already running a mutant")
    def test_each_mutant_fails_the_suite(self):
        source = (HERE / "clean_loop.py").read_text(encoding="utf-8")
        for name, old, new in self.MUTANTS:
            with self.subTest(mutant=name), tempfile.TemporaryDirectory() as room:
                self.assertEqual(source.count(old), 1, old)
                scripts = Path(room) / "scripts"
                scripts.mkdir()
                Path(room, "references").symlink_to(SKILL / "references")
                for name_ in ("tell_lint.py", "tell_rules.json", "review_families.json"):
                    shutil.copy(HERE / name_, scripts)
                broken = scripts / "clean_loop.py"
                broken.write_text(source.replace(old, new), encoding="utf-8")
                done = subprocess.run(
                    [sys.executable, "-m", "unittest", "test_clean_loop"],
                    cwd=HERE, capture_output=True, text=True,
                    env={**os.environ, "CLEAN_LOOP_PATH": str(broken)})
                self.assertNotEqual(done.returncode, 0, name)
                self.assertRegex(done.stderr, r"FAILED \(")


class Cli(unittest.TestCase):
    def run_cli(self, *args):
        return subprocess.run([sys.executable, "-I", str(SCRIPT), *args],
                              capture_output=True, text=True)

    def test_init_then_clean_record_exits_zero(self):
        with tempfile.TemporaryDirectory() as room:
            room = Path(room)
            (room / "draft.md").write_text(CLEAN, encoding="utf-8")
            (room / "audit.json").write_text(json.dumps(audit(CLEAN, "a1")), encoding="utf-8")
            state = str(room / "state.json")
            done = self.run_cli("init", "--state", state, "--text", str(room / "draft.md"))
            self.assertEqual(done.returncode, 0, done.stderr)
            done = self.run_cli("record", "--state", state, "--text",
                                str(room / "draft.md"), "--audit", str(room / "audit.json"))
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertIn("CLEAN", done.stdout)

    def test_continue_exits_one_and_a_bad_audit_exits_two(self):
        with tempfile.TemporaryDirectory() as room:
            room = Path(room)
            (room / "draft.md").write_text(CLEAN, encoding="utf-8")
            state = str(room / "state.json")
            self.run_cli("init", "--state", state, "--text", str(room / "draft.md"))
            (room / "bad.json").write_text("not json", encoding="utf-8")
            done = self.run_cli("record", "--state", state, "--text",
                                str(room / "draft.md"), "--audit", str(room / "bad.json"))
            self.assertEqual(done.returncode, 2)
            self.assertIn("audit", done.stderr)
            (room / "audit.json").write_text(
                json.dumps(audit(CLEAN, "a1", [finding("The cache")])), encoding="utf-8")
            done = self.run_cli("record", "--state", state, "--text",
                                str(room / "draft.md"), "--audit", str(room / "audit.json"))
            self.assertEqual(done.returncode, 1)
            self.assertIn("CONTINUE", done.stdout)

    def test_reopen_then_record_takes_another_round(self):
        with tempfile.TemporaryDirectory() as room:
            room = Path(room)
            (room / "draft.md").write_text(CLEAN, encoding="utf-8")
            (room / "a1.json").write_text(json.dumps(audit(CLEAN, "a1")), encoding="utf-8")
            (room / "a2.json").write_text(json.dumps(audit(CLEAN, "a2")), encoding="utf-8")
            state = str(room / "state.json")
            draft = str(room / "draft.md")
            self.run_cli("init", "--state", state, "--text", draft)
            self.run_cli("record", "--state", state, "--text", draft,
                         "--audit", str(room / "a1.json"))
            done = self.run_cli("record", "--state", state, "--text", draft,
                                "--audit", str(room / "a2.json"))
            self.assertEqual(done.returncode, 2)
            self.assertIn("already ended", done.stderr)
            done = self.run_cli("reopen", "--state", state)
            self.assertEqual(done.returncode, 0, done.stderr)
            done = self.run_cli("record", "--state", state, "--text", draft,
                                "--audit", str(room / "a2.json"))
            self.assertEqual(done.returncode, 0, done.stderr)

    def test_init_refuses_to_overwrite_a_running_loop(self):
        with tempfile.TemporaryDirectory() as room:
            room = Path(room)
            (room / "draft.md").write_text(CLEAN, encoding="utf-8")
            state = str(room / "state.json")
            self.run_cli("init", "--state", state, "--text", str(room / "draft.md"))
            done = self.run_cli("init", "--state", state, "--text", str(room / "draft.md"))
            self.assertEqual(done.returncode, 2)
            self.assertIn("already exists", done.stderr)

    def test_plan_prints_the_size_and_its_reasons(self):
        with tempfile.TemporaryDirectory() as room:
            draft = Path(room) / "draft.md"
            draft.write_text(words(2000), encoding="utf-8")
            done = self.run_cli("plan", "--text", str(draft), "--public")
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertIn("size: XL", done.stdout)
            self.assertIn("public", done.stdout)
            self.assertIn("rough", done.stdout)
            self.assertIn("for the full cap of 3 rounds", done.stdout)
            self.assertIn("R25", done.stdout)

    def test_init_takes_a_size_and_refuses_a_higher_cap_without_the_owner(self):
        with tempfile.TemporaryDirectory() as room:
            room = Path(room)
            (room / "draft.md").write_text(CLEAN, encoding="utf-8")
            state = room / "state.json"
            draft = str(room / "draft.md")
            done = self.run_cli("init", "--state", str(state), "--text", draft,
                                "--size", "M", "--max-rounds", "4")
            self.assertEqual(done.returncode, 2)
            self.assertIn("owner", done.stderr)
            self.assertFalse(state.exists())
            done = self.run_cli("init", "--state", str(state), "--text", draft,
                                "--size", "L", "--max-rounds", "4", "--owner-approved")
            self.assertEqual(done.returncode, 0, done.stderr)
            saved = json.loads(state.read_text(encoding="utf-8"))
            self.assertEqual((saved["size"], saved["max_rounds"]), ("L", 4))
            self.assertEqual(saved["cap_raised"]["from"], 3)

    def test_init_without_a_size_uses_the_plan_and_never_s(self):
        with tempfile.TemporaryDirectory() as room:
            room = Path(room)
            (room / "draft.md").write_text(words(2000), encoding="utf-8")
            (room / "short.md").write_text(CLEAN, encoding="utf-8")
            for name, draft in (("a.json", "draft.md"), ("b.json", "short.md")):
                done = self.run_cli("init", "--state", str(room / name),
                                    "--text", str(room / draft))
                self.assertEqual(done.returncode, 0, done.stderr)
            sizes = [json.loads((room / name).read_text(encoding="utf-8"))["size"]
                     for name in ("a.json", "b.json")]
            self.assertEqual(sizes, ["L", "M"])

    def test_record_takes_several_audits(self):
        with tempfile.TemporaryDirectory() as room:
            room = Path(room)
            draft = room / "draft.md"
            draft.write_text(CLEAN, encoding="utf-8")
            (room / "g.json").write_text(json.dumps(general(CLEAN, "g1")),
                                         encoding="utf-8")
            (room / "t.json").write_text(json.dumps(targeted(CLEAN, "t1")),
                                         encoding="utf-8")
            state = str(room / "state.json")
            self.run_cli("init", "--state", state, "--text", str(draft), "--size", "L")
            done = self.run_cli("record", "--state", state, "--text", str(draft),
                                "--audit", str(room / "g.json"))
            self.assertEqual(done.returncode, 2)
            self.assertIn("needs a targeted audit", done.stderr)
            done = self.run_cli("record", "--state", state, "--text", str(draft),
                                "--audit", str(room / "g.json"),
                                "--audit", str(room / "t.json"))
            self.assertEqual(done.returncode, 0, done.stderr + done.stdout)


if __name__ == "__main__":
    unittest.main()
