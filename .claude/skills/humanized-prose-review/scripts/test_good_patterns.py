"""Tests for references/good-patterns.md, the page of habits that replace tells.

Run from the skill folder: python3 -m unittest discover -s scripts
GOOD_PATTERNS_PATH swaps in another copy of the page, which is how a
planted defect is shown to fail the suite without editing the page.

Four checks, each with a must-fail fixture:
(a) every example that is not marked Weaker passes tell_lint with no
    blocking finding;
(b) every tell ID on the page is a heading in one of the three catalogs;
(c) every habit outside the last section has a Source line, and every
    habit inside it is marked Unsourced;
(d) the index table and the habits' Replaces lines agree.

Blind spot: the checks read the page's structure and run the linter on
the examples. They cannot tell whether a source says what its entry
claims, or whether an example is a good one.
"""
import os
import re
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
SKILL = HERE.parent
REFERENCES = SKILL / "references"
PAGE = Path(os.environ.get("GOOD_PATTERNS_PATH", REFERENCES / "good-patterns.md"))
UNSOURCED_SECTION = "Habits with no published source"
TELL_ID = re.compile(r"§\d+|\b[AR]\d+\b")
CATALOGS = (
    ("humanizer-4.0.0.md", re.compile(r"^### (\d+)\. ", re.M), "§"),
    ("additional-tells.md", re.compile(r"^### A(\d+)\. ", re.M), "A"),
    ("researched-tells.md", re.compile(r"^### R(\d+)\. ", re.M), "R"),
)

sys.path.insert(0, str(HERE))
import tell_lint as lint  # noqa: E402


def catalog_ids():
    ids = set()
    for name, heading, prefix in CATALOGS:
        text = (REFERENCES / name).read_text(encoding="utf-8")
        ids.update(prefix + number for number in heading.findall(text))
    return ids


def habits(text):
    """Each habit as (number, section title, body), in page order."""
    found = []
    section = None
    current = None
    for line in text.split("\n"):
        if line.startswith("## "):
            section = line[3:].strip()
            current = None
            continue
        match = re.match(r"### (\d+)\. ", line)
        if match:
            current = [int(match.group(1)), section, []]
            found.append(current)
        elif current is not None:
            current[2].append(line)
    return [(number, title, "\n".join(body)) for number, title, body in found]


def examples(text):
    """Each blockquote block as (line, label, text without the quote marks)."""
    blocks = []
    lines = text.split("\n")
    label = ""
    index = 0
    while index < len(lines):
        line = lines[index]
        if line.startswith(">"):
            start = index
            body = []
            while index < len(lines) and lines[index].startswith(">"):
                body.append(re.sub(r"^> ?", "", lines[index]))
                index += 1
            blocks.append((start + 1, label, "\n".join(body)))
            continue
        if line.strip():
            label = line.strip()
        index += 1
    return blocks


def replaces(text):
    """Habit number -> the tell IDs on its Replaces line."""
    table = {}
    for number, _, body in habits(text):
        match = re.search(r"^Replaces:(.*?)(?:\n\n|\Z)", body, re.M | re.S)
        table[number] = set(TELL_ID.findall(match.group(1))) if match else None
    return table


def index_table(text):
    """Tell ID -> habit numbers, from the rows of the index table."""
    table = {}
    for tell, numbers in re.findall(r"^\| (\S+) \| ([\d, ]+) \|$", text, re.M):
        table[tell] = {int(n) for n in numbers.split(",")}
    return table


def check_examples(text):
    problems = []
    for line, label, body in examples(text):
        if label.startswith("Weaker"):
            continue
        for finding in lint.scan(body)["blocking"]:
            problems.append("line %d: %s %s" % (line, finding["rule"], finding["text"]))
    return problems


def check_ids(text, known):
    return sorted(set(TELL_ID.findall(text)) - known)


def check_sources(text):
    problems = []
    entries = habits(text)
    sections = [title for _, title, _ in entries]
    if UNSOURCED_SECTION in sections and sections[-1] != UNSOURCED_SECTION:
        problems.append("the unsourced section is not the last habit section")
    for number, title, body in entries:
        if title == UNSOURCED_SECTION:
            if not re.search(r"^Unsourced\.", body, re.M):
                problems.append("habit %d is in the last section but not marked" % number)
            if re.search(r"^Source:", body, re.M):
                problems.append("habit %d is in the last section but has a Source line"
                                % number)
        elif not re.search(r"^Source: \S", body, re.M):
            problems.append("habit %d has no Source line" % number)
    if re.search(r"house rule", text, re.I):
        problems.append("the page labels something a house rule")
    return problems


def check_index(text):
    problems = []
    from_lines = {}
    for number, tells in replaces(text).items():
        if tells is None:
            problems.append("habit %d has no Replaces line" % number)
            continue
        for tell in tells:
            from_lines.setdefault(tell, set()).add(number)
    from_index = index_table(text)
    for tell in sorted(set(from_lines) | set(from_index)):
        if from_lines.get(tell) != from_index.get(tell):
            problems.append("%s: Replaces lines give %s, index gives %s" % (
                tell, sorted(from_lines.get(tell, ())), sorted(from_index.get(tell, ()))))
    return problems


PAGE_TEXT = PAGE.read_text(encoding="utf-8")
FIXTURE = """# Fixture

## Words

### 1. Use the short word

Source: Strunk, rule 13 (verified).

Weaker:

> Additionally, the robust layer is crucial.

Better:

> The layer retries each request.

Replaces: §12.

## Habits with no published source

### 2. Say how many you checked

Unsourced.

> Six of 212 repositories import it.

Replaces: R5.

## Index

| Tell | Habits |
|---|---|
| §12 | 1 |
| R5 | 2 |
"""


class FixtureBaseline(unittest.TestCase):
    """The fixture passes every check, so each defect below is the only fault."""

    def test_fixture_is_clean(self):
        self.assertEqual(check_examples(FIXTURE), [])
        self.assertEqual(check_ids(FIXTURE, catalog_ids()), [])
        self.assertEqual(check_sources(FIXTURE), [])
        self.assertEqual(check_index(FIXTURE), [])


class PlantedDefects(unittest.TestCase):
    """Must-fail cases: each check finds a defect planted in the fixture."""

    def test_a_better_example_with_a_strong_tell_fails(self):
        planted = FIXTURE.replace("The layer retries each request.",
                                  "Let's dive in: the layer retries.")
        self.assertTrue(check_examples(planted))

    def test_an_unlabeled_example_is_checked_too(self):
        planted = FIXTURE.replace("Six of 212 repositories import it.",
                                  "Great question! Six import it.")
        self.assertTrue(check_examples(planted))

    def test_a_weaker_example_is_not_checked(self):
        planted = FIXTURE.replace("Additionally, the robust layer is crucial.",
                                  "Let's dive in: the layer retries.")
        self.assertEqual(check_examples(planted), [])

    def test_an_unknown_tell_id_fails(self):
        planted = FIXTURE.replace("Replaces: §12.", "Replaces: §12, A99.")
        self.assertEqual(check_ids(planted, catalog_ids()), ["A99"])

    def test_a_habit_without_a_source_line_fails(self):
        planted = FIXTURE.replace("Source: Strunk, rule 13 (verified).", "")
        self.assertTrue(check_sources(planted))

    def test_an_unmarked_habit_in_the_last_section_fails(self):
        planted = FIXTURE.replace("Unsourced.", "Source: none.")
        self.assertTrue(check_sources(planted))

    def test_a_house_rule_label_fails(self):
        planted = FIXTURE.replace("Unsourced.", "Unsourced.\n\nHouse rule.")
        self.assertTrue(check_sources(planted))

    def test_an_index_row_that_disagrees_fails(self):
        planted = FIXTURE.replace("| R5 | 2 |", "| R5 | 1, 2 |")
        self.assertTrue(check_index(planted))

    def test_a_tell_missing_from_the_index_fails(self):
        planted = FIXTURE.replace("Replaces: R5.", "Replaces: R5, §1.")
        self.assertTrue(check_index(planted))


class Page(unittest.TestCase):
    """The page itself, with floors so an empty parse cannot pass."""

    def test_parse_floors(self):
        self.assertGreaterEqual(len(habits(PAGE_TEXT)), 40)
        better = [b for b in examples(PAGE_TEXT) if not b[1].startswith("Weaker")]
        self.assertGreaterEqual(len(better), 40)
        self.assertGreaterEqual(len(index_table(PAGE_TEXT)), 50)
        self.assertGreaterEqual(len(catalog_ids()), 60)

    def test_habits_are_numbered_in_order(self):
        numbers = [number for number, _, _ in habits(PAGE_TEXT)]
        self.assertEqual(numbers, list(range(1, len(numbers) + 1)))

    def test_a_better_examples_pass_the_lint(self):
        self.assertEqual(check_examples(PAGE_TEXT), [])

    def test_b_every_tell_id_is_in_a_catalog(self):
        self.assertEqual(check_ids(PAGE_TEXT, catalog_ids()), [])

    def test_c_every_habit_is_sourced_or_marked_unsourced(self):
        self.assertEqual(check_sources(PAGE_TEXT), [])

    def test_d_index_matches_the_replaces_lines(self):
        self.assertEqual(check_index(PAGE_TEXT), [])


if __name__ == "__main__":
    unittest.main()
