"""Tests for tell_lint.py, following the gate-integrity standard block.

Run from the skill folder: python3 -m unittest discover -s scripts
TELL_LINT_PATH swaps in another checker, which is how the mutant test works.
"""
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
CHECKER = Path(os.environ.get("TELL_LINT_PATH", HERE / "tell_lint.py"))
RULES = HERE / "tell_rules.json"


def load_checker():
    spec = importlib.util.spec_from_file_location("tell_lint", CHECKER)
    module = importlib.util.module_from_spec(spec)
    sys.modules["tell_lint"] = module
    spec.loader.exec_module(module)
    return module


lint = load_checker()


def run_cli(*args, stdin=None):
    return subprocess.run(
        [sys.executable, "-I", str(CHECKER), *args],
        input=stdin, capture_output=True, text=True)


def ids(result):
    return [f["rule"] for f in result["findings"]]


class RuleProbes(unittest.TestCase):
    """Block item 5: every rule proves its own spelling and its near miss."""

    def test_rule_inventory_floor_and_named_member(self):
        rules = lint.load_rules()
        self.assertGreaterEqual(len(rules), 80)
        self.assertIn("not-just", [r["id"] for r in rules])
        self.assertIn("buried-instruction", [r["id"] for r in rules])
        self.assertIn("container-hold", [r["id"] for r in rules])

    def test_every_rule_catches_its_probe_exactly_once(self):
        for rule in lint.load_rules():
            self.assertTrue(rule["probes"])
            for probe in rule["probes"]:
                with self.subTest(rule=rule["id"], probe=probe):
                    result = lint.scan(probe, plain=rule.get("plain", False))
                    self.assertEqual(ids(result).count(rule["id"]), 1)

    def test_every_near_miss_finds_nothing_for_its_rule(self):
        for rule in lint.load_rules():
            self.assertTrue(rule["near_misses"])
            for probe in rule["near_misses"]:
                with self.subTest(rule=rule["id"], probe=probe):
                    result = lint.scan(probe, plain=rule.get("plain", False))
                    self.assertEqual(ids(result).count(rule["id"]), 0)

    def test_rule_ids_are_unique(self):
        names = [r["id"] for r in lint.load_rules()]
        self.assertEqual(len(names), len(set(names)))


class Masking(unittest.TestCase):
    """Block item 6: code, URLs and front matter neither trigger nor satisfy."""

    def test_inline_code_is_not_scanned(self):
        self.assertEqual(ids(lint.scan("Call `delve` with one argument today.")), [])

    def test_fenced_code_is_not_scanned(self):
        text = "Run this command now.\n\n```\nlet's dive in\n```\n\nThen stop it."
        self.assertEqual(ids(lint.scan(text)), [])

    def test_url_is_not_scanned(self):
        text = "See https://example.com/delve/tapestry for the full list."
        self.assertEqual(ids(lint.scan(text)), [])

    def test_front_matter_is_not_scanned(self):
        text = "---\ntitle: delve\n---\n\nThe body has ordinary words in it."
        self.assertEqual(ids(lint.scan(text)), [])

    def test_masking_keeps_offsets_so_lines_stay_true(self):
        text = "```\ncode\n```\n\nWe delve here."
        self.assertEqual(lint.scan(text)["findings"][0]["line"], 5)

    def test_residue_rules_still_read_inside_urls(self):
        text = "See https://example.com/a?utm_source=chatgpt.com for it."
        self.assertEqual(ids(lint.scan(text)), ["url-residue"])

    def test_a_hit_inside_double_quotes_is_listed_but_does_not_block(self):
        result = lint.scan('The author wrote "let\'s dive in" as a joke.')
        self.assertEqual(ids(result), ["staged-opener"])
        self.assertTrue(result["findings"][0]["quoted"])
        self.assertEqual(result["blocking"], [])

    def test_a_hit_inside_a_blockquote_does_not_block(self):
        result = lint.scan("> Let's dive in, the source said.\n\nPlain text here.")
        self.assertEqual(result["blocking"], [])


class CodeRules(unittest.TestCase):
    """A "code" rule reads inline code spans; fenced code stays masked."""

    def test_code_rule_sees_a_span_that_other_rules_cannot(self):
        self.assertEqual(ids(lint.scan("`src/a` holds the types.")), ["container-hold"])

    def test_code_rule_ignores_fenced_code(self):
        text = "Run this now.\n\n```\n`src/a` holds the types.\n```\n\nThen stop."
        self.assertEqual(ids(lint.scan(text)), [])


class ObservedExamples(unittest.TestCase):
    """Converted register entries: the verbatim example fails, the rewrite passes."""

    CASES = [
        ("container-hold",
         "- `src/runtime`, `src/program`, `src/facade`: will hold the Effect shell,"
         " the wiring and the CLI. They hold no code.",
         "`src/runtime`, `src/program` and `src/facade` are empty. The Effect shell"
         " will go in `src/runtime`, the wiring in `src/program` and the CLI in"
         " `src/facade`."),
        ("status-contrast", "Planned, not built.",
         "Only the Domain types, the decoders and the pacing function have code so"
         " far. The rest of this page describes the design."),
        ("status-heading", "## Event log (planned)\n\nThe log is append-only.",
         "## Event log\n\nThe log is append-only."),
        ("status-bold-repeat",
         "- **Built:** the decoders.\n- **Planned:** the CLI.",
         "The decoders have code. The CLI is still a design."),
        ("buried-instruction",
         "For sequence diagrams of a tranche and of a launch attempt, the hold\n"
         "states, a plain-words account of pacing, and what exists today, read\n"
         "docs/how-it-works.md. Each src/ layer has a README linked from there.",
         "Read docs/how-it-works.md next. It has diagrams of one batch of work"
         " and of how foreman decides to start an agent, explains how pacing"
         " works, and lists what exists today. Each source directory has its own"
         " README, linked from that page."),
    ]

    def test_example_fails_and_rewrite_passes(self):
        for rule, bad, good in self.CASES:
            with self.subTest(rule=rule):
                self.assertIn(rule, [f["rule"] for f in lint.scan(bad)["blocking"]])
                self.assertEqual(ids(lint.scan(good)), [])

    NOTES = [
        ("hedged-intent",
         "Row polymorphism is the intended bridge to TypeScript's structural\n"
         "flexibility",
         "Waxwing uses row polymorphism to give TypeScript programmers the\n"
         "flexibility they expect from structural types."),
        ("would-chain",
         "Planned inference would collect the row from the operations a\n"
         "function calls. Construction requirements and failures would be\n"
         "accounted for where a service is constructed. Adding a service or\n"
         "error family would no longer require copying its name through every\n"
         "caller. Explicit signatures would still limit what a function is\n"
         "allowed to do.",
         "We plan to have the compiler work out a function's requirements for\n"
         "you. It will look at the services and operations the function uses\n"
         "and add them to the function's type, in the part of the type called\n"
         "its row. If you write a function's type yourself, the compiler still\n"
         "checks the body against it."),
        ("passive-vague-verb",
         "Construction requirements and failures would be accounted for where a\n"
         "service is constructed.",
         "When code constructs a service, the compiler will add that service's\n"
         "own requirements and possible errors to the constructing code's type."),
        ("staged-claim",
         "The hypothesis is that these features can make dependencies and\n"
         "errors compose without a new environment type, error union or\n"
         "transformer stack for every combination.",
         "We expect inferred rows to let you call functions that need\n"
         "different services, or that fail in different ways, without writing\n"
         "any glue types to combine them."),
        ("vague-influence",
         "Koka, Unison and Effekt inform the effect system's lineage.",
         "Koka, Unison and Effekt are research languages whose type checkers\n"
         "track side effects."),
        ("deserves",
         "Dependencies, expected failures, external interaction, state and\n"
         "divergence deserve precise descriptions instead of one catch-all IO.",
         "A function's type will list five kinds of effect. Haskell gives all\n"
         "five the single type `IO`."),
        ("gerund-pair", "the type itself lists the printing and the throwing.",
         "The `<console,exn>` part says that the function may print and may\n"
         "throw."),
        ("headless-summary",
         "whether it changes state, and whether it might run forever, instead\n"
         "of putting all of that under one IO type as Haskell does.",
         "whether it changes state, and whether it might run forever.\n"
         "Haskell gives all five the single type `IO`."),
        ("touch-change", "It won't touch your verbatim examples.",
         "The agent will not edit any entry's Example field, which quotes the\n"
         "original text exactly."),
        ("contrast-density",
         "Fix the file, rather than editing the file under it, and"
         " cross-reference instead of duplicating.",
         "Cross-reference the existing entry."),
        ("unreasoned-preference",
         "a note when the phrase repeats within a short span. That beats\n"
         "blocking every single use.",
         "It will not block a single use, because one phrase of that kind is\n"
         "often the clearest way to state a choice."),
    ]

    def test_noted_example_is_found_without_blocking_and_rewrite_passes(self):
        for rule, bad, good in self.NOTES:
            with self.subTest(rule=rule):
                result = lint.scan(bad)
                self.assertIn(rule, ids(result))
                self.assertNotIn(rule, [f["rule"] for f in result["blocking"]])
                self.assertNotIn(rule, ids(lint.scan(good)))

    def test_punctuation_example_is_found_by_both_rules_and_rewrite_by_neither(self):
        bad = ('It checks rules, skills and gates. The label is "not shown to change\n'
               'behavior", which a reader may miss.')
        good = ('It checks rules, skills, and gates. The label is "not shown to change\n'
                'behavior," which a reader may miss.')
        result = lint.scan(bad)
        for rule in ("quote-punctuation", "serial-comma"):
            with self.subTest(rule=rule):
                self.assertIn(rule, ids(result))
                self.assertNotIn(rule, [f["rule"] for f in result["blocking"]])
                self.assertNotIn(rule, ids(lint.scan(good)))

    def test_domain_noun_hold_is_not_the_tell(self):
        text = ("Foreman creates a hold when a step fails. `foreman release` clears"
                " that hold, and `src/domain/hold.ts` defines it.")
        self.assertNotIn("container-hold", ids(lint.scan(text)))


class SurveyRules(unittest.TestCase):
    """Rules from the December 2026 survey: each example fires, its rewrite does not.

    Removing or breaking any of these rules fails this class.
    """

    CASES = [
        ("shaped-debate",
         "Her campaign also contributed to wider discussions about marriage.",
         "Her campaign argued for legal protection in marriage."),
        ("wider-part", "The chapel forms part of the wider history of the parish.",
         "The chapel belongs to the parish."),
        ("notability-claim",
         "His work has been extensively documented across major national media.",
         "Two newspapers reported on his work."),
        ("source-identifies",
         "His parliamentary biography records that he served as president.",
         "He served as president."),
        ("caveat-shape",
         "Such readings should be distinguished from peer-reviewed research.",
         "Peer-reviewed research reaches a different conclusion."),
        ("assurance-stack",
         "Improved clarity, flow, and readability of the plot section.",
         "Shortened the plot section."),
        ("writing-markup",
         'writing{variant="standard" id="62841"} Added a short biography.',
         "Added a short biography."),
        ("faux-reveal", "What nobody tells you about caching is the cost.",
         "Caching costs memory."),
        ("actually-lives", "That is where the complexity actually lives.",
         "Most of the complexity is in the parser."),
        ("rising-phrase", "This matters because the cache is shared.",
         "The cache is shared, so one bad entry reaches every user."),
        ("dependable", "The queue is dependable.", "The queue has not lost a job."),
        ("default-name", "Mara Vale opened the door.", "Ines opened the door."),
        ("conclusion-opener", "In short, the cache works.", "The cache works."),
    ]

    def test_every_survey_rule_is_present(self):
        present = {r["id"] for r in lint.load_rules()}
        for rule, _, _ in self.CASES:
            with self.subTest(rule=rule):
                self.assertIn(rule, present)

    def test_example_fires_and_rewrite_does_not(self):
        for rule, bad, good in self.CASES:
            with self.subTest(rule=rule):
                self.assertIn(rule, ids(lint.scan(bad)))
                self.assertNotIn(rule, ids(lint.scan(good)))


class InanimateAgent(unittest.TestCase):
    """R25: a document or abstraction noun as the subject of an agent verb.

    The rule refers to A5 because R25 says "**Lint:** none" and the catalog
    contract test holds it to that. It is a note: on the repository's own
    prose it found literal uses (a database table, a Variant label) beside
    real ones, so it lists candidates for an auditor and never blocks.
    Each case gives the number of findings the rule must report. Removing the rule, or one of its guards, fails
    this class (see RuleMutant and CheckerMutant).
    """

    CASES = [
        # Sentences the owner found in reviewed prose.
        ("A last section holds habits.", 1),
        ("Explain why the claim holds.", 1),
        ("A known citation rests on a particular summary.", 1),
        ("Each extra word weakens the words around it.", 1),
        ("A list strips out the because and so.", 1),
        ("Cut it before the word does any work.", 1),
        # Other verbs and shapes from R25, A1 and A5.
        ("The sentence earns its place.", 1),
        ("Most of the biography now rests on the NDB entry.", 1),
        ("The example does the work of a definition.", 1),
        ("These two paragraphs pay for the detour.", 1),
        ("The heading wants a verb.", 1),
        ("The rule decides which tier applies.", 1),
        ("Each label knows its section.", 1),
        ("The claim still holds true.", 1),
        ("The doc held three plans.", 1),
        ("The table holds the options.", 1),
        ("The comments will remember the reason.", 1),
        ("The point sits in the second paragraph.", 1),
        # Literal containers, data, people, and idioms.
        ("The table holds 2 GB.", 0),
        ("The database holds every order.", 0),
        ("The bucket holds the logs.", 0),
        ("The hash table holds the keys.", 0),
        ("Readers hold the subject in mind.", 0),
        ("Ask the people who hold it.", 0),
        ("The claim holds up under review.", 0),
        ("The inequality holds for every n.", 0),
        ("Readers like lists of things.", 0),
        ("The documents held by the archive are open.", 0),
        ("The word carries the number.", 0),
        # Quoted and blockquoted examples are data, not the writer's prose.
        ('The catalog quotes "the section holds habits" as its example.', 0),
        ('R25 lists "A trigger holds", "the rule holds" and more.', 0),
        ("> A last section holds habits.\n\nThe rewrite names the reader.", 0),
        ('R25 quotes "A trigger holds only\nwhen", "the section holds habits".', 0),
        # An unclosed quotation ends with its paragraph.
        ('The page said "stop here.\n\nThe section holds habits.', 1),
    ]

    def test_rule_is_present_as_a_note(self):
        tiers = {r["id"]: r["tier"] for r in lint.load_rules()}
        self.assertEqual(tiers.get("inanimate-agent"), "note")

    def test_each_case_finds_the_rule_the_stated_number_of_times(self):
        for text, count in self.CASES:
            with self.subTest(text=text):
                self.assertEqual(ids(lint.scan(text)).count("inanimate-agent"), count)

    def test_a_hit_does_not_block_even_beside_a_weak_tell(self):
        result = lint.scan("A last section holds habits, rather than rules.")
        self.assertIn("inanimate-agent", ids(result))
        self.assertEqual(result["blocking"], [])


class ParticipialSeries(unittest.TestCase):
    """R1: an -ing noun that ends a comma list is a list item, not a clause."""

    def count(self, text):
        return ids(lint.scan(text)).count("participial-clause")

    def test_a_gerund_item_at_the_end_of_a_noun_list_is_not_a_clause(self):
        text = ("Each record keeps the question type, difficulty, position,"
                " reasoning pattern.")
        self.assertEqual(self.count(text), 0)

    def test_a_gerund_item_inside_a_list_is_not_a_clause(self):
        self.assertEqual(self.count("Sort by owner, size, loading time, age."), 0)

    def test_a_clause_after_a_long_first_item_still_fires(self):
        text = "In 2020, the job finished, leaving the queue empty for a day."
        self.assertEqual(self.count(text), 1)

    def test_a_clause_after_one_comma_still_fires(self):
        self.assertEqual(self.count("The job finished, leaving it."), 1)

    def test_a_clause_after_one_short_clause_and_an_and_still_fires(self):
        text = "The deploy ran, and then it stopped, leaving logs."
        self.assertEqual(self.count(text), 1)
        self.assertEqual(self.count("The job ran, and it stopped, leaving logs."), 1)
        # Neither item holds a pronoun or a past tense, so only the "and"
        # guard sees the clause here.
        self.assertEqual(self.count("Builds fail, and CI retries, leaving logs."), 1)

    def test_a_clause_after_two_short_clauses_without_and_still_fires(self):
        for text in ["The deploy ran, then it stopped, leaving logs.",
                     "The job started, it failed, leaving the queue full.",
                     "We pushed, CI ran, rejecting the build."]:
            with self.subTest(text=text):
                self.assertEqual(self.count(text), 1)

    def test_noun_phrase_lists_still_do_not_fire(self):
        rule = next(r for r in lint.load_rules() if r["id"] == "participial-clause")
        texts = rule["near_misses"] + [
            "Sort by owner, size, loading time, age.",
            "question type, difficulty, position, reasoning pattern",
            "Check the name, the size, the loading order."]
        for text in texts:
            with self.subTest(text=text):
                self.assertEqual(self.count(text), 0)

    def test_a_noun_ending_in_ing_is_not_a_clause(self):
        words = ["nothing", "something", "anything", "everything", "thing",
                 "morning", "evening", "string", "spring", "ceiling", "bring",
                 "king", "ring", "sing", "wing"]
        for word in words:
            with self.subTest(word=word):
                self.assertEqual(self.count("The job ran, %s else." % word), 0)


class ReviewNearMisses(unittest.TestCase):
    """Technical sentences a reviewer found matching survey rules, and the
    tells those rules must still catch after the fix."""

    CASES = [
        ("conclusion-opener", "In short runs the cache stays cold.", 0),
        ("conclusion-opener", "In short, the cache works.", 1),
        ("source-identifies", "Its record lists every write since boot.", 0),
        ("source-identifies", "Its profile describes the CPU hotspots.", 0),
        ("source-identifies", "Its listing describes the fields.", 0),
        ("source-identifies", "His personal website identifies him as a pilot.", 1),
        ("assurance-stack",
         "This improved readability and maintainability of the parser.", 0),
        ("assurance-stack", "It improves clarity and accuracy of error messages.", 0),
        ("assurance-stack", "Revised the section for clarity and compliance.", 1),
        ("assurance-stack", "Updated the section and improved sourcing and neutrality.", 1),
        ("writing-markup", 'Render {variant="primary" id="12"} in the template.', 0),
        ("writing-markup", ':::writing{variant="document" id="68427"} Text.', 1),
        ("rising-phrase", "A lookahead parser keeps looking ahead.", 0),
        ("rising-phrase", "Looking ahead, the team plans a second run.", 1),
    ]

    def test_each_case_finds_its_rule_the_stated_number_of_times(self):
        for rule, text, count in self.CASES:
            with self.subTest(rule=rule, text=text):
                self.assertEqual(ids(lint.scan(text)).count(rule), count)


class PlainLanguageRules(unittest.TestCase):
    """A12 and A13: plain-language rules from FPLG and Garner, not AI tells.

    Each case gives the number of findings its rule must report. Removing
    either rule, or one of its guards, fails this class (see RuleMutant).
    """

    CASES = [
        ("shall-requirement", "The client shall retry the request.", 1),
        ("shall-requirement", "Each reviewer shall not approve their own change.", 1),
        ("shall-requirement", "The service\nshall log every failure.", 1),
        ("shall-requirement", "The job, once queued, shall run to the end.", 1),
        ("shall-requirement", "Shall we start?", 0),
        ("shall-requirement", "Shall I open the issue?", 0),
        ("shall-requirement", "When shall the team meet?", 0),
        ("shall-requirement",
         'The license says "the above notice shall be included in all copies".', 0),
        ("shall-requirement", "The client SHALL retry, in the sense RFC 2119 defines.", 0),
        ("shall-requirement", "We shall see whether the cache holds.", 0),
        ("shall-requirement", "The client must retry the request.", 0),
        ("heavy-connective-opener", "However, the cache is cold.", 1),
        ("heavy-connective-opener", "The test passed. Furthermore, the build is green.", 1),
        ("heavy-connective-opener", "Consequently the job stopped.", 1),
        ("heavy-connective-opener", "Nevertheless, we shipped it.", 1),
        ("heavy-connective-opener", "This, however, fails.", 0),
        ("heavy-connective-opener", "However you configure it, the cache stays cold.", 0),
        ("heavy-connective-opener", "But the cache is cold.", 0),
        ("heavy-connective-opener", "Additionally, the cache is warm.", 0),
        ("ai-word", "Additionally, the cache is warm.", 1),
        ("heavy-connective-opener", "Moreover, the cache is warm.", 0),
        ("research-word", "Moreover, the cache is warm.", 1),
    ]

    def test_both_rules_are_present_with_their_tiers(self):
        tiers = {r["id"]: r["tier"] for r in lint.load_rules()}
        self.assertEqual(tiers.get("shall-requirement"), "weak")
        self.assertEqual(tiers.get("heavy-connective-opener"), "note")

    def test_each_case_finds_its_rule_the_stated_number_of_times(self):
        for rule, text, count in self.CASES:
            with self.subTest(rule=rule, text=text):
                self.assertEqual(ids(lint.scan(text)).count(rule), count)

    def test_a_heavy_opener_never_blocks(self):
        result = lint.scan("However, the job is not just fast. Consequently it ships.")
        self.assertNotIn("heavy-connective-opener",
                         [f["rule"] for f in result["blocking"]])

    def test_a_shall_requirement_blocks_only_beside_another_tell(self):
        alone = lint.scan("The client shall retry the request.")
        self.assertEqual(alone["blocking"], [])
        beside = lint.scan("The client shall retry, rather than fail.")
        self.assertIn("shall-requirement", [f["rule"] for f in beside["blocking"]])


class RuleMutant(unittest.TestCase):
    """Block item 7 for rules: a rules file missing a rule, or a guard
    of one, must fail this suite."""

    @staticmethod
    def drop(rules, rule_id):
        return [r for r in rules if r["id"] != rule_id]

    @staticmethod
    def change(rules, rule_id, old, new):
        out = []
        for rule in rules:
            rule = dict(rule)
            if rule["id"] == rule_id:
                assert old in rule["pattern"], (rule_id, old)
                rule["pattern"] = rule["pattern"].replace(old, new)
            out.append(rule)
        return out

    @staticmethod
    def uncase(rules, rule_id):
        return [dict(r, case=False) if r["id"] == rule_id else r for r in rules]

    @unittest.skipIf("TELL_LINT_PATH" in os.environ, "already running a mutant")
    def test_each_rule_mutant_fails_the_suite(self):
        rules = json.loads(RULES.read_text(encoding="utf-8"))
        mutants = [
            ("no shall-requirement", self.drop(rules, "shall-requirement")),
            ("no heavy-connective-opener", self.drop(rules, "heavy-connective-opener")),
            ("shall inside quotation marks counts",
             self.change(rules, "shall-requirement", '(?![^"', '(?!X[^"')),
            ("lowercase however counts", self.uncase(rules, "heavy-connective-opener")),
            ("no inanimate-agent", self.drop(rules, "inanimate-agent")),
            ("holds up counts", self.change(rules, "inanimate-agent", "(?:up|by)", "(?:by)")),
            ("held by counts", self.change(rules, "inanimate-agent", "(?:up|by)", "(?:up)")),
            ("a quantity held counts",
             self.change(rules, "inanimate-agent", r"(?!\s+[\d$])", "")),
            ("a hash table counts", self.change(rules, "inanimate-agent", "(?<!hash )", "")),
            ("quoted examples count",
             [dict(r, unquoted=False) if r["id"] == "inanimate-agent" else r
              for r in rules]),
        ]
        for name, mutated in mutants:
            with self.subTest(mutant=name), tempfile.TemporaryDirectory() as room:
                shutil.copy(HERE / "tell_lint.py", room)
                Path(room, "tell_rules.json").write_text(
                    json.dumps(mutated), encoding="utf-8")
                done = subprocess.run(
                    [sys.executable, "-m", "unittest", "test_tell_lint"],
                    cwd=HERE, capture_output=True, text=True,
                    env={**os.environ, "TELL_LINT_PATH": str(Path(room, "tell_lint.py"))})
                self.assertNotEqual(done.returncode, 0)
                self.assertRegex(done.stderr, r"FAILED \(")


class Tiers(unittest.TestCase):
    def test_one_strong_hit_blocks(self):
        result = lint.scan("Here's the thing about caching in this service.")
        self.assertEqual([f["rule"] for f in result["blocking"]], ["staged-opener"])

    def test_one_weak_hit_alone_does_not_block(self):
        result = lint.scan("The cache is a valuable part of this service.")
        self.assertEqual(ids(result), ["ai-word"])
        self.assertEqual(result["blocking"], [])

    def test_two_distinct_weak_rules_in_one_paragraph_block(self):
        result = lint.scan("The cache is valuable. It can be argued that it helps.")
        self.assertEqual(sorted(f["rule"] for f in result["blocking"]),
                         ["ai-word", "waffle"])

    def test_the_same_weak_rule_twice_is_not_company(self):
        result = lint.scan("A valuable cache and a robust queue sit here.")
        self.assertEqual(result["blocking"], [])

    def test_a_note_never_blocks_and_is_not_company(self):
        result = lint.scan("The cache is valuable. All of this is in the README.")
        self.assertEqual(sorted(ids(result)), ["ai-word", "headless-summary"])
        self.assertEqual(result["blocking"], [])

    def test_weak_rules_in_separate_paragraphs_are_not_company(self):
        text = "The cache is valuable.\n\nIt can be argued that it helps."
        self.assertEqual(lint.scan(text)["blocking"], [])


class Isbn(unittest.TestCase):
    def test_bad_checksum_is_flagged(self):
        self.assertEqual(ids(lint.scan("See ISBN 978-0-306-40615-8 for this.")),
                         ["isbn-checksum"])

    def test_good_isbn13_and_isbn10_pass(self):
        text = "See ISBN 978-0-306-40615-7 and ISBN 0-306-40615-2 for this."
        self.assertEqual(ids(lint.scan(text)), [])


class PlainMode(unittest.TestCase):
    def test_markdown_syntax_is_a_tell_only_in_plain_text(self):
        text = "The **enzyme** breaks starch down in the mouth."
        self.assertEqual(ids(lint.scan(text)), [])
        self.assertEqual(ids(lint.scan(text, plain=True)), ["markdown-leak"])

    def test_plain_mode_does_not_mask_backticks(self):
        self.assertIn("ai-word", ids(lint.scan("We `delve` here.", plain=True)))


class KeepList(unittest.TestCase):
    """Block section 4: reviewed and pinned, an unused entry fails."""

    def test_entry_clears_its_finding_and_stays_visible(self):
        keep = [{"rule": "staged-opener", "text": "Here's the thing", "count": 1,
                 "reason": "the author's voice"}]
        result = lint.scan("Here's the thing about caching.", keep=keep)
        self.assertEqual(result["blocking"], [])
        self.assertEqual(result["kept"][0]["rule"], "staged-opener")

    def test_entry_that_matches_nothing_is_an_error(self):
        keep = [{"rule": "staged-opener", "text": "Here's the thing", "count": 1,
                 "reason": "voice"}]
        with self.assertRaisesRegex(lint.LintError, "keep entry matches nothing"):
            lint.scan("Ordinary words about caching.", keep=keep)

    def test_a_new_use_beyond_the_pinned_count_still_blocks(self):
        keep = [{"rule": "staged-opener", "text": "Here's the thing", "count": 1,
                 "reason": "voice"}]
        text = "Here's the thing about caching. Here's the thing about queues."
        self.assertEqual(len(lint.scan(text, keep=keep)["blocking"]), 1)

    def test_entry_without_a_reason_is_an_error(self):
        keep = [{"rule": "staged-opener", "text": "Here's the thing", "count": 1}]
        with self.assertRaisesRegex(lint.LintError, "keep entry needs"):
            lint.scan("Here's the thing about caching.", keep=keep)

    def test_whole_rule_entry_covers_a_voice_sample(self):
        keep = [{"rule": "dash", "all": True, "reason": "sample uses dashes"}]
        result = lint.scan("The plan — such as it is — works.", keep=keep)
        self.assertEqual(result["blocking"], [])
        self.assertEqual(len(result["kept"]), 2)


class Metrics(unittest.TestCase):
    def test_counts_prose_words_only(self):
        result = lint.scan("One two three.\n\n```\nfour five\n```\n")
        self.assertEqual(result["metrics"]["words"], 3)

    def test_reports_sentence_spread_and_participle_rate(self):
        text = "Short one here. This sentence is quite a lot longer, adding words."
        metrics = lint.scan(text)["metrics"]
        self.assertEqual(metrics["sentences"], 2)
        self.assertGreater(metrics["sentence_length_stdev"], 0)
        self.assertGreater(metrics["participial_per_1000_words"], 0)


class Cli(unittest.TestCase):
    """Block items 1, 2, 3 and 9: named messages and both modes."""

    def write(self, data, suffix=".md"):
        handle = tempfile.NamedTemporaryFile(suffix=suffix, delete=False)
        handle.write(data)
        handle.close()
        self.addCleanup(os.unlink, handle.name)
        return handle.name

    def test_clean_text_exits_zero(self):
        done = run_cli(self.write(b"The cache holds recent rows for a minute."))
        self.assertEqual(done.returncode, 0, done.stderr)

    def test_planted_tell_exits_one_and_names_the_rule(self):
        done = run_cli(self.write(b"Let's dive in to caching."))
        self.assertEqual(done.returncode, 1)
        self.assertIn("staged-opener", done.stdout)

    def test_report_mode_exits_zero_on_the_same_tell(self):
        done = run_cli("--report", self.write(b"Let's dive in to caching."))
        self.assertEqual(done.returncode, 0)
        self.assertIn("staged-opener", done.stdout)

    def test_missing_file_fails_with_a_named_message(self):
        done = run_cli("/no/such/file.md")
        self.assertEqual(done.returncode, 2)
        self.assertIn("cannot read", done.stderr)

    def test_binary_input_fails_with_a_named_message(self):
        done = run_cli(self.write(b"\xff\xfe\x00bad"))
        self.assertEqual(done.returncode, 2)
        self.assertIn("not UTF-8", done.stderr)

    def test_empty_input_fails(self):
        done = run_cli(self.write(b"   \n"))
        self.assertEqual(done.returncode, 2)
        self.assertIn("no prose", done.stderr)

    def test_code_only_input_fails_because_nothing_was_scanned(self):
        done = run_cli(self.write(b"```\ncode\n```\n"))
        self.assertEqual(done.returncode, 2)
        self.assertIn("no prose", done.stderr)

    def test_stdin_is_read_with_a_dash(self):
        done = run_cli("-", stdin="Let's dive in to caching.")
        self.assertEqual(done.returncode, 1)

    def test_json_output_parses(self):
        done = run_cli("--json", self.write(b"Let's dive in to caching."))
        self.assertEqual(json.loads(done.stdout)["blocking"][0]["rule"], "staged-opener")

    def test_broken_rules_file_fails(self):
        done = run_cli("--rules", self.write(b"[{\"id\": \"x\"}]", ".json"),
                       self.write(b"Words."))
        self.assertEqual(done.returncode, 2)
        self.assertIn("rule", done.stderr)

    def test_invalid_rule_regex_fails(self):
        rule = {"id": "x", "tier": "weak", "ref": "R1", "pattern": "(",
                "probes": ["a"], "near_misses": ["b"]}
        done = run_cli("--rules", self.write(json.dumps([rule]).encode(), ".json"),
                       self.write(b"Words."))
        self.assertEqual(done.returncode, 2)
        self.assertIn("rule x", done.stderr)

    def test_empty_rules_file_fails(self):
        done = run_cli("--rules", self.write(b"[]", ".json"), self.write(b"Words."))
        self.assertEqual(done.returncode, 2)
        self.assertIn("no rules", done.stderr)


class CatalogContract(unittest.TestCase):
    """Rules and catalogs agree in both directions."""

    @classmethod
    def setUpClass(cls):
        refs = SKILL / "references"
        humanizer = (refs / "humanizer-4.0.0.md").read_text(encoding="utf-8")
        additional = (refs / "additional-tells.md").read_text(encoding="utf-8")
        cls.researched = (refs / "researched-tells.md").read_text(encoding="utf-8")
        cls.sections = set()
        cls.sections |= {"§" + n for n in re.findall(r"^### (\d+)\.", humanizer, re.M)}
        cls.sections |= set(re.findall(r"^### (A\d+)\.", additional, re.M))
        cls.r_sections = set(re.findall(r"^### (R\d+)\.", cls.researched, re.M))
        cls.sections |= cls.r_sections
        cls.observed = (refs / "observed-tells.md").read_text(encoding="utf-8")
        cls.o_sections = set(re.findall(r"^### (O\d+)\.", cls.observed, re.M))
        cls.sections |= cls.o_sections

    def test_catalog_inventory_is_not_empty(self):
        self.assertGreaterEqual(len(self.sections), 40)
        self.assertIn("R1", self.sections)

    def test_every_rule_refers_to_a_real_catalog_section(self):
        for rule in lint.load_rules():
            with self.subTest(rule=rule["id"]):
                self.assertIn(rule["ref"], self.sections)

    def test_every_researched_tell_has_a_rule_or_says_it_has_none(self):
        covered = {r["ref"] for r in lint.load_rules()}
        blocks = re.split(r"^### ", self.researched, flags=re.M)[1:]
        self.assertGreaterEqual(len(blocks), 15)
        for block in blocks:
            name = block.split(".", 1)[0]
            with self.subTest(section=name):
                self.assertIn("**Lint:**", block)
                says_none = "**Lint:** none" in block
                self.assertNotEqual(name in covered, says_none)


class ObservedRegister(unittest.TestCase):
    """The register's fields are present and its statuses agree with the rules."""

    FIELDS = ("Observed", "Example", "Why", "Rewrite", "Mechanizable", "Status",
              "Checklist")

    @classmethod
    def setUpClass(cls):
        text = (SKILL / "references" / "observed-tells.md").read_text(encoding="utf-8")
        text = re.split(r"^## ", text, flags=re.M)[0]
        cls.entries = {}
        for block in re.split(r"^### ", text, flags=re.M)[1:]:
            match = re.match(r"(O\d+)\.", block)
            if match:
                cls.entries[match.group(1)] = block

    def test_register_inventory_floor(self):
        self.assertGreaterEqual(len(self.entries), 49)
        self.assertIn("O2", self.entries)

    def test_every_entry_has_every_field_in_order(self):
        for name, block in self.entries.items():
            with self.subTest(entry=name):
                places = [block.find("**%s:**" % field) for field in self.FIELDS]
                self.assertNotIn(-1, places)
                self.assertEqual(places, sorted(places))
                self.assertRegex(block, r"\*\*Observed:\*\* \d{4}-\d{2}-\d{2}")
                self.assertRegex(block, r"\*\*Mechanizable:\*\* (?:yes|partly|no)\b")

    def status(self, block):
        line = block.split("**Status:**", 1)[1].split("**Checklist:**", 1)[0]
        return " ".join(line.split())

    def test_status_is_open_judgment_only_or_converted(self):
        for name, block in self.entries.items():
            with self.subTest(entry=name):
                self.assertRegex(self.status(block),
                                 r"^(?:open|judgment-only|converted to `[a-z-]+`"
                                 r"(?:, `[a-z-]+`)*)$")

    def test_converted_status_and_rule_refs_agree_both_ways(self):
        rules = lint.load_rules()
        for name, block in self.entries.items():
            with self.subTest(entry=name):
                listed = set(re.findall(r"`([a-z-]+)`", self.status(block)))
                refs = {r["id"] for r in rules if r["ref"] == name}
                self.assertEqual(listed, refs)


class RegisterRewrites(unittest.TestCase):
    """The register's Rewrite blocks must not show the tells it records.

    Each block is scanned with its blockquote markers and double quotes
    removed, so the rewrite is read as prose. It fails on any blocking
    finding and on any finding of a rule converted from the register.
    scripts/keep/observed-rewrites.keep.json lists the fragments that must
    stay verbatim (a rewrite that quotes a phrase it discusses), each with
    its entry and a reason; an unused keep entry is an error.
    """

    KEEP = HERE / "keep" / "observed-rewrites.keep.json"

    @classmethod
    def setUpClass(cls):
        text = (SKILL / "references" / "observed-tells.md").read_text(encoding="utf-8")
        entries, worked = re.split(r"^## Worked example\b.*$", text, flags=re.M)
        cls.rewrites = {}
        body = worked.split("\nRewrite:\n", 1)[1]
        cls.rewrites["worked-example"] = re.sub(r"^> ?", "", body, flags=re.M).replace('"', "")
        for block in re.split(r"^### ", entries, flags=re.M)[1:]:
            match = re.match(r"(O\d+)\.", block)
            if match:
                body = block.split("**Rewrite:**", 1)[1].split("**Mechanizable:**", 1)[0]
                body = re.sub(r"^> ?", "", body, flags=re.M).replace('"', "")
                cls.rewrites[match.group(1)] = body
        cls.keep = json.loads(cls.KEEP.read_text(encoding="utf-8"))

    def test_every_entry_has_a_rewrite_to_scan(self):
        self.assertGreaterEqual(len(self.rewrites), 50)
        self.assertIn("worked-example", self.rewrites)
        for name, body in self.rewrites.items():
            with self.subTest(entry=name):
                self.assertRegex(body, r"\w")

    def test_keep_entries_name_real_entries_and_give_reasons(self):
        for entry in self.keep:
            with self.subTest(entry=entry):
                self.assertIn(entry["entry"], self.rewrites)
                self.assertTrue(entry.get("reason"))

    def test_no_rewrite_blocks_or_shows_a_register_tell(self):
        for name, body in self.rewrites.items():
            with self.subTest(entry=name):
                keep = [{k: v for k, v in e.items() if k != "entry"}
                        for e in self.keep if e["entry"] == name]
                result = lint.scan(body, keep=keep)
                self.assertEqual([(f["rule"], f["text"]) for f in result["blocking"]], [])
                own = [(f["rule"], f["text"]) for f in result["findings"]
                       if f["ref"].startswith("O")]
                self.assertEqual(own, [])

    def test_a_planted_tell_in_a_rewrite_fails(self):
        result = lint.scan("Foreman will start the agent. It won't touch the log.")
        self.assertIn("touch-change", ids(result))


class CheckerMutant(unittest.TestCase):
    """Block item 7: a broken checker must fail this suite."""

    MUTANTS = [
        ("scans nothing", "for rule in rules:", "for rule in []:"),
        ("never blocks", "if finding[\"tier\"] == \"strong\"", "if False"),
        ("skips masking", "masked = mask(text, plain)", "masked = text"),
        ("hides code spans", "spans_visible = mask(text, plain, spans=False)",
         "spans_visible = masked"),
        ("code rules read raw text", "spans_visible = mask(text, plain, spans=False)",
         "spans_visible = text"),
        ("notes block like weak tells",
         'live = [f for f in findings if not f["quoted"] and f["tier"] != "note"]',
         'live = [f for f in findings if not f["quoted"]]'),
        ("list items count as clauses",
         'if rule.get("series") and in_series(source, start):',
         "if False:"),
        ("an and clause counts as a list item",
         'r"),\\s+(?!and\\b|or\\b)("', 'r"),\\s+("'),
        ("a clause without and counts as a list item",
         "not any(CLAUSE_ITEM.search(item) for item in before.groups())",
         "True"),
        ("quoted examples count for an unquoted rule",
         'if rule.get("unquoted") and in_quotation(text, start):', "if False:"),
        ("a quotation wrapped from an earlier line is not seen",
         "return is_quoted(text, offset) or len(", "return is_quoted(text, offset) and len("),
        ("the quote count runs from the start of the text",
         "paragraph = text[breaks[-1] if breaks else 0:offset]",
         "paragraph = text[0:offset]"),
    ]

    @unittest.skipIf("TELL_LINT_PATH" in os.environ, "already running a mutant")
    def test_each_mutant_fails_the_suite(self):
        source = (HERE / "tell_lint.py").read_text(encoding="utf-8")
        for name, old, new in self.MUTANTS:
            with self.subTest(mutant=name), tempfile.TemporaryDirectory() as room:
                self.assertIn(old, source)
                broken = Path(room) / "tell_lint.py"
                broken.write_text(source.replace(old, new), encoding="utf-8")
                shutil.copy(RULES, room)
                done = subprocess.run(
                    [sys.executable, "-m", "unittest", "test_tell_lint"],
                    cwd=HERE, capture_output=True, text=True,
                    env={**os.environ, "TELL_LINT_PATH": str(broken)})
                self.assertNotEqual(done.returncode, 0)
                self.assertRegex(done.stderr, r"FAILED \(")


class BritishSpelling(unittest.TestCase):
    """A11: British spelling. The British forms come from the rule's own
    word list, so this file names none and passes the repository's
    spelling gate."""

    def setUp(self):
        self.rule = next(r for r in lint.load_rules()
                         if r["id"] == "british-spelling")
        self.british = {w["american"]: w["british"] for w in self.rule["words"]}

    def test_the_pattern_is_exactly_the_word_list(self):
        listed = sorted(w["british"] for w in self.rule["words"])
        inside = self.rule["pattern"][len(r"\b(?:"):-len(r")\b")]
        self.assertEqual(sorted(inside.split("|")), listed)
        self.assertGreaterEqual(len(listed), 70)

    def test_each_word_blocks_and_its_american_form_passes(self):
        for word in self.rule["words"]:
            with self.subTest(word=word["british"]):
                bad = lint.scan("The %s is here." % word["british"])
                self.assertIn("british-spelling", [f["rule"] for f in bad["blocking"]])
                good = lint.scan("The %s is here." % word["american"])
                self.assertNotIn("british-spelling", ids(good))

    def test_the_verbatim_example_fails_and_the_rewrite_passes(self):
        example = "Each gap's label is %s in the room the gap leaves." % (
            self.british["centered"])
        rewrite = "Each gap's label is centered in the room the gap leaves."
        self.assertIn("british-spelling", ids(lint.scan(example)))
        self.assertEqual(ids(lint.scan(rewrite)), [])

    def test_a_quoted_british_form_does_not_block(self):
        quoted = 'Fowler wrote "%s" for it.' % self.british["color"]
        self.assertEqual(lint.scan(quoted)["blocking"], [])


if __name__ == "__main__":
    unittest.main()
