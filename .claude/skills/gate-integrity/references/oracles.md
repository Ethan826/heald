# Oracles, equivalence checks and regression mutants

Detailed techniques for gates that compare outputs, and for showing that
a regression test detects its defect. SKILL.md sections 6 and 7 state
the obligations; this file covers how to meet them.

Two related techniques are covered in adversarial-procedure-review and
not repeated here: fixing an oracle's grammar and bounds before running
it (and labeling any change made after a run), with cross-checks of a
fast search's "none found" against brute force; and testing a failure
classifier by injecting each failure directly.

## Independent oracles

Use an oracle to compute the expected answer independently of the code
under test.

- Share no logic with the procedure. If the oracle calls the same
  helper, parser or normalizer, both can agree on the same wrong answer.
  If sharing is unavoidable, you must name the shared function beside
  the oracle and add cases whose expected answers bypass it, for
  example a table of inputs and answers written by hand. Agreement
  between the oracle and procedure gives no evidence about the shared
  function. Only the cases that bypass it in the oracle test it.
- Test the oracle's sensitivity. Corrupt the value the oracle reads
  back, on purpose, and require the comparison to fail. A comparison
  that still passes against a corrupted read-back is comparing nothing,
  for example because both sides were read from the same cache.
- State the oracle's bounds. An oracle that enumerates inputs is
  exhaustive only within its grammar and sizes. Report results with
  those bounds.

## Census of observed features

A generator of test inputs can drift until it tests very little: a
filter rejects most cases, a weighting change starves a branch, or a
refactor removes a constructor. The design can still describe cases
the generator no longer produces.

- Count the features the generated inputs actually exercised during the
  run (each constructor, each branch of interest, each edge such as the
  empty case and the maximum size). Derive the counts from the inputs
  that reached the test.
- Set hard minimums for each, and fail the run if any falls short.
- Report the census beside the result, so a reader sees what the pass
  covered.

## Equivalence checks

When a change should preserve behavior (a refactor, an optimization, a
rewrite of a matcher), compare its outputs on a corpus of inputs.

- An optimization must land beside the approved definition so reviewers
  keep the reference that defines the expected behavior.
  Prove the faster version equal to that definition, or test equality
  on full families of inputs and state the bounds.
- Compare against an exact truth where one exists, such as a
  reference implementation or recorded outputs that were themselves
  checked. A comparison against the parent build only shows that
  nothing changed, including the bugs.
- When the parent build is the baseline, build it from the branch's
  merge-base. A main branch that has moved since the branch forked
  attributes other people's changes to this one.
- Size the corpus to the risk. Run corpus-wide or exhaustive
  comparisons for changes to core behavior, stored state or saved
  formats. A local change gets a corpus that covers its paths.
- Report the kind of each difference as well as the count. An expected
  improvement, an accepted change and an unexplained difference need
  different decisions.

## Regression mutants: mechanics

The obligation (SKILL.md section 6): every regression fix demonstrates
detection, with a mutant row where the harness supports one and a
recorded reproduction otherwise. test-first describes the basic method.
These are the details that make a mutant trustworthy.

### The expected failure names the symptom

A mutant row must compare the named test's complete assertion message
exactly, including the expected and actual values. A defect can change
why an input is refused without changing whether it is. Use the
assertion itself as the unit of comparison and leave out the harness's
progress lines and timings. A compile error, a timeout or an unrelated
assertion must fail the comparison. Before comparing, remove only
parts named beside the test and shown to vary across runs of the same
code, such as a temporary path. Keep rule names, reasons, counts and
subjects.

```ts
// illustration: a mutant row
{
  defect: "discount applied twice when coupon and sale overlap",
  restore: "patches/double-discount.diff",
  test: "pricing.overlap.test.ts",
  expectedAssertion: "Order total mismatch\nExpected: 90.00\nReceived: 81.00",
}
```

### Put the mutant where the defect is raised

Restore the defect at the line that produced it. A mutant that breaks
an earlier stage (the input parser, a fixture loader, an import) makes
the test fail, but for a reason the fix never addressed. The row then
passes while proving nothing about the fix.

### Restorations that take several edits

Some defects cannot be restored in one change: the fix touched several
files, or the surrounding code has since moved. That is not an
exemption. Either restore the defect across the needed edits, as one
patch, or reproduce it on the commit before the fix and record the
command and both outputs. Record which method was used.

### Verify the clone

A mutant runs in an isolated copy, so restoring the defect cannot
damage the real tree. Check that the copy is really isolated and really
current:

- Make the copy without hard links. A copy made with hard links shares
  file contents with the original, so writing the mutant into the copy
  writes it into the real tree. Copy file contents, or use a fresh worktree.
- Show once that an incremental build of the copy equals a clean build,
  or use a clean build. A stale build artifact can pass or fail
  independently of the mutant.
- Discard the copy and confirm the test passes again on the real tree.

### Probes that might hang

A restored defect can turn a failure into an infinite loop or a
deadlock. Run each mutant in a child process with a timeout, and treat
a timeout as its own outcome. A timeout is not the expected symptom
unless the row says it is.

## What this evidence shows

- A mutant proves the test detects the defect it restores, and only
  that one.
- An oracle comparison proves agreement within its bounds and its
  corpus.
- A census shows which features the run exercised. Whether the test
  checked them correctly depends on its assertions.

Write these limits beside the result.
