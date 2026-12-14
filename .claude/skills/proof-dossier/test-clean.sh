#!/usr/bin/env bash
# Tests check-axioms.sh's clean step by running the script itself on
# fixture projects: a root package `proj` with one path dependency `dep`.
#
# 1. Clean run: a marker left in proj/.lake/build is gone afterwards and
#    proj's .olean files are newer than the run's start; dep's marker
#    survives and no dep .olean is newer (a bare `lake clean` deletes it).
# 2. A root lakefile.toml or lakefile.lean that mentions buildDir fails,
#    naming the file, and both build directories are left as they were.
# 3. A `sorry` reaches the gate only through the source search and
#    sorryAx in the regenerated axioms report:
#    a. a `sorry` in dep that the reported theorem uses fails through
#       sorryAx, even when the committed report already holds it;
#    b. a `sorry` in a dep declaration that no reported theorem uses
#       passes, though its warning is in the build log;
#    c. a `sorry` in proj's own module fails the source search;
#    d. so does a `sorry` in the top-level module Proj.lean, in a private
#       theorem no reported theorem uses;
#    e. and one in Extra.lean, a second default target of the root package
#       outside <source-dir>, in a private theorem nothing uses.
# 4. The gate refuses symbolic links, before it deletes anything:
#    a. proj/.lake linked to dep/.lake fails with the refusal message, and
#       dep's build marker survives (the old clean deleted it through the
#       link);
#    b. Extra.lean linked to a source outside proj that holds a private
#       theorem with sorry fails with the refusal message naming the link
#       (the old source search skipped it and the gate passed), and proj's
#       build marker survives.
# 5. The source search is one recursive grep with no list of paths:
#    a. enough long-named empty .lean files to exceed ARG_MAX, plus one
#       unused private theorem with sorry, fail the source search (one grep
#       over every path as arguments could not run, and the gate passed);
#    b. a sorry in a .lean file two directories down fails it too.
#
# Needs lean and lake on PATH (elan's default toolchain), so it is not in
# CI. Run it from anywhere: bash test-clean.sh
# CHECK_AXIOMS=<path> runs another copy of the gate (a mutant or an older
# version) instead of the one beside this file.
# Exit 0 prints "test-clean: OK (N checks)"; 1 on a failed check; 2 when
# lake is missing.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
gate="${CHECK_AXIOMS:-$here/check-axioms.sh}"
command -v lake > /dev/null || { echo "test-clean: lake not found on PATH" >&2; exit 2; }
work=$(mktemp -d "${TMPDIR:-/tmp}/check-axioms-clean-test.XXXXXX")
trap 'rm -rf "$work"' EXIT

checks=0
fail() { echo "test-clean: FAIL: $*" >&2; exit 1; }
pass() { checks=$((checks + 1)); echo "ok: $*"; }

DEP_CLEAN='theorem Dep.base : 1 + 1 = 2 := rfl'
# warn.sorry off: the dep's "declaration uses sorry" warning is not
# printed, so only the axioms report can catch the placeholder.
DEP_SORRY='set_option warn.sorry false in
theorem Dep.base : 1 + 1 = 2 := sorry'
# Dep.base is clean; Dep.unused, which Proj.uses does not use, has a
# sorry with its warning on.
DEP_UNUSED_SORRY='theorem Dep.base : 1 + 1 = 2 := rfl
theorem Dep.unused : 2 + 2 = 4 := sorry'
MAIN_CLEAN='import Dep
theorem Proj.uses : 1 + 1 = 2 := Dep.base'
MAIN_SORRY='theorem Proj.uses : 1 + 1 = 2 := sorry'
# The top-level module with a private theorem that nothing uses.
TOP_SORRY='import Proj.Main
private theorem Proj.hidden : 2 + 2 = 4 := sorry'
# A second root library, Extra, that nothing imports.
AUX_CLEAN='theorem Extra.fine : 2 + 2 = 4 := rfl'
AUX_SORRY='private theorem Extra.hidden : 2 + 2 = 4 := sorry'

# fixture <name> [extra root lakefile line] [aux]: writes <name>/dep and
# <name>/proj, builds both and commits proj's axioms report. With a third
# argument, proj also has a library Extra (Extra.lean) as a second default
# target.
fixture() {
  local root="$work/$1" extra=${2:-} aux=${3:-}
  mkdir -p "$root/dep" "$root/proj/Proj"
  cat > "$root/dep/lakefile.toml" <<'EOF'
name = "dep"
defaultTargets = ["Dep"]

[[lean_lib]]
name = "Dep"
EOF
  printf '%s\n' "$DEP_CLEAN" > "$root/dep/Dep.lean"
  {
    echo 'name = "proj"'
    if [ -n "$aux" ]; then
      echo 'defaultTargets = ["Proj", "Extra"]'
    else
      echo 'defaultTargets = ["Proj"]'
    fi
    if [ -n "$extra" ]; then echo "$extra"; fi
    echo
    echo '[[require]]'
    echo 'name = "dep"'
    echo 'path = "../dep"'
    echo
    echo '[[lean_lib]]'
    echo 'name = "Proj"'
    if [ -n "$aux" ]; then
      echo
      echo '[[lean_lib]]'
      echo 'name = "Extra"'
    fi
  } > "$root/proj/lakefile.toml"
  if [ -n "$aux" ]; then printf '%s\n' "$AUX_CLEAN" > "$root/proj/Extra.lean"; fi
  echo 'import Proj.Main' > "$root/proj/Proj.lean"
  printf '%s\n' "$MAIN_CLEAN" > "$root/proj/Proj/Main.lean"
  printf 'import Proj\n#print axioms Proj.uses\n' > "$root/proj/Axioms.lean"
  echo 'Proj.uses' > "$root/proj/theorems.txt"
  if ! (cd "$root/proj" && lake build && lake env lean Axioms.lean > axioms-report.txt) \
      > "$root/fixture.log" 2>&1; then
    cat "$root/fixture.log" >&2
    fail "fixture $1 did not build"
  fi
  [ -d "$root/proj/.lake/build" ] || fail "fixture $1: no proj/.lake/build after the build"
  [ -d "$root/dep/.lake/build" ] || fail "fixture $1: no dep/.lake/build after the build"
}

# mark <name>: leaves a marker in each build directory and a stamp file
# that every later build output is newer than.
mark() {
  local root="$work/$1"
  touch "$root/proj/.lake/build/MARKER" "$root/dep/.lake/build/MARKER"
  sleep 1
  touch "$root/stamp"
  sleep 1
}

# run_gate <name>: runs check-axioms.sh from proj; sets STATUS, OUT, ERR.
run_gate() {
  local root="$work/$1"
  STATUS=0
  (cd "$root/proj" && bash "$gate" Proj Axioms.lean axioms-report.txt theorems.txt) \
    > "$root/gate.out" 2> "$root/gate.err" || STATUS=$?
  OUT="$root/gate.out" ERR="$root/gate.err"
}

newer_oleans() { find "$1" -name '*.olean' -newer "$2" | wc -l | tr -d ' '; }
oleans() { find "$1" -name '*.olean' | wc -l | tr -d ' '; }

show() { cat "$OUT" "$ERR" >&2; }

# 1. Clean run.
fixture clean
mark clean
r="$work/clean"
[ "$(oleans "$r/dep/.lake/build")" -gt 0 ] || fail "clean: dep has no .olean before the run"
run_gate clean
[ "$STATUS" -eq 0 ] || { show; fail "clean: the gate failed (exit $STATUS)"; }
[ ! -e "$r/proj/.lake/build/MARKER" ] || fail "clean: proj's build directory was not removed"
pass "clean: proj's marker is gone"
[ "$(newer_oleans "$r/proj/.lake/build" "$r/stamp")" -gt 0 ] ||
  fail "clean: proj was not rebuilt"
pass "clean: proj was rebuilt"
[ -e "$r/dep/.lake/build/MARKER" ] || fail "clean: dep's build directory was removed"
pass "clean: dep's marker survives"
[ "$(newer_oleans "$r/dep/.lake/build" "$r/stamp")" -eq 0 ] ||
  fail "clean: dep was rebuilt"
pass "clean: dep was not rebuilt"

# 2. buildDir in the root lakefile, even the default: fail, remove nothing.
fixture builddir 'buildDir = ".lake/build"'
mark builddir
r="$work/builddir"
run_gate builddir
[ "$STATUS" -eq 1 ] || { show; fail "buildDir: want exit 1, got $STATUS"; }
grep -q 'lakefile.toml mentions buildDir' "$ERR" || { show; fail "buildDir: no message naming lakefile.toml"; }
pass "buildDir: exit 1 naming lakefile.toml"
[ -e "$r/proj/.lake/build/MARKER" ] && [ -e "$r/dep/.lake/build/MARKER" ] ||
  fail "buildDir: a build directory was removed"
[ "$(newer_oleans "$r" "$r/stamp")" -eq 0 ] || fail "buildDir: something was rebuilt"
pass "buildDir: both build directories untouched"

# The same guard for lakefile.lean. The script fails before Lake runs, so
# this fixture needs no build.
r="$work/builddir-lean"
mkdir -p "$r/proj/Proj" "$r/proj/.lake/build"
printf 'import Lake\nopen Lake DSL\npackage proj where\n  buildDir := ".lake/build"\n' \
  > "$r/proj/lakefile.lean"
printf '%s\n' "$MAIN_CLEAN" > "$r/proj/Proj/Main.lean"
touch "$r/proj/.lake/build/MARKER"
run_gate builddir-lean
[ "$STATUS" -eq 1 ] || { show; fail "buildDir (lakefile.lean): want exit 1, got $STATUS"; }
grep -q 'lakefile.lean mentions buildDir' "$ERR" ||
  { show; fail "buildDir (lakefile.lean): no message naming lakefile.lean"; }
[ -e "$r/proj/.lake/build/MARKER" ] || fail "buildDir (lakefile.lean): .lake/build was removed"
pass "buildDir: lakefile.lean names the file and removes nothing"

# 3a. A sorry in the dependency, used by Proj.uses, with the committed
# report regenerated after it, so the report holds sorryAx and matches:
# only the sorryAx check can catch it.
fixture depsorry
r="$work/depsorry"
printf '%s\n' "$DEP_SORRY" > "$r/dep/Dep.lean"
if ! (cd "$r/proj" && lake build && lake env lean Axioms.lean > axioms-report.txt) \
    > "$r/fixture.log" 2>&1; then
  cat "$r/fixture.log" >&2
  fail "dep sorry: the fixture did not rebuild"
fi
grep -q 'sorryAx' "$r/proj/axioms-report.txt" ||
  fail "dep sorry: the committed report does not hold sorryAx"
run_gate depsorry
[ "$STATUS" -eq 1 ] || { show; fail "dep sorry: want exit 1, got $STATUS"; }
grep -q 'FAIL: sorryAx in the regenerated axioms report' "$ERR" ||
  { show; fail "dep sorry: the gate did not fail on sorryAx in the report"; }
pass "dep sorry: caught through sorryAx though the committed report matches"

# 3b. A sorry in a dependency declaration no reported theorem uses. Dep is
# changed after the fixture's build, so the gate's build compiles it and
# its warning is in the build log; the gate still passes.
fixture depunused
r="$work/depunused"
printf '%s\n' "$DEP_UNUSED_SORRY" > "$r/dep/Dep.lean"
run_gate depunused
[ "$STATUS" -eq 0 ] || { show; fail "dep unused sorry: want exit 0, got $STATUS"; }
pass "dep unused sorry: a dependency's warning does not fail the gate"

# 3c. A sorry in the project's own module: the source search.
fixture ownsorry
r="$work/ownsorry"
printf '%s\n' "$MAIN_SORRY" > "$r/proj/Proj/Main.lean"
run_gate ownsorry
[ "$STATUS" -eq 1 ] || { show; fail "own sorry: want exit 1, got $STATUS"; }
grep -q 'FAIL: sorry or admit in the sources' "$ERR" ||
  { show; fail "own sorry: the source search did not catch it"; }
pass "own sorry: caught by the source search"

# 3d. A sorry in the top-level module Proj.lean, in a private theorem no
# reported theorem uses, so only the source search can catch it: the
# report still matches and holds no sorryAx.
fixture topsorry
r="$work/topsorry"
printf '%s\n' "$TOP_SORRY" > "$r/proj/Proj.lean"
run_gate topsorry
[ "$STATUS" -eq 1 ] || { show; fail "top-level sorry: want exit 1, got $STATUS"; }
grep -q 'FAIL: sorry or admit in the sources' "$ERR" ||
  { show; fail "top-level sorry: the source search did not catch it"; }
pass "top-level sorry: Proj.lean is in the source search"

# 3e. A sorry in Extra.lean, a second default target of the root package
# outside the source directory Proj, in a private theorem nothing uses.
# The gate's `lake build` builds Extra, but the report still matches and
# holds no sorryAx, so only the source search can catch it.
fixture extrasorry '' aux
r="$work/extrasorry"
printf '%s\n' "$AUX_SORRY" > "$r/proj/Extra.lean"
run_gate extrasorry
[ "$STATUS" -eq 1 ] || { show; fail "second target sorry: want exit 1, got $STATUS"; }
grep -q 'FAIL: sorry or admit in the sources' "$ERR" ||
  { show; fail "second target sorry: the source search did not catch it"; }
pass "second target sorry: Extra.lean is in the source search"

# 4a. proj/.lake is a symbolic link to dep/.lake. The script fails before
# Lake runs, so this fixture needs no build.
r="$work/lakelink"
mkdir -p "$r/dep/.lake/build" "$r/proj/Proj"
printf 'name = "proj"\ndefaultTargets = ["Proj"]\n\n[[lean_lib]]\nname = "Proj"\n' \
  > "$r/proj/lakefile.toml"
echo 'theorem Proj.uses : 1 + 1 = 2 := rfl' > "$r/proj/Proj/Main.lean"
echo 'import Proj.Main' > "$r/proj/Proj.lean"
touch "$r/dep/.lake/build/MARKER"
ln -s ../dep/.lake "$r/proj/.lake"
run_gate lakelink
[ "$STATUS" -eq 1 ] || { show; fail "symlinked .lake: want exit 1, got $STATUS"; }
grep -q 'FAIL: .lake in the project root is a symbolic link' "$ERR" ||
  { show; fail "symlinked .lake: no refusal message"; }
pass "symlinked .lake: exit 1 with the refusal message"
[ -e "$r/dep/.lake/build/MARKER" ] || fail "symlinked .lake: dep's build marker was removed"
pass "symlinked .lake: dep's build marker survives"

# 4b. Extra.lean is a symbolic link to a source outside proj holding a
# private theorem with sorry. Lake builds through the link, and the report
# still matches and holds no sorryAx.
fixture extralink '' aux
r="$work/extralink"
mkdir -p "$r/elsewhere"
printf '%s\n' "$AUX_SORRY" > "$r/elsewhere/Hidden.lean"
rm "$r/proj/Extra.lean"
ln -s ../elsewhere/Hidden.lean "$r/proj/Extra.lean"
touch "$r/proj/.lake/build/MARKER"
run_gate extralink
[ "$STATUS" -eq 1 ] || { show; fail "symlinked source: want exit 1, got $STATUS"; }
grep -q 'FAIL: symbolic link under the project root: ./Extra.lean' "$ERR" ||
  { show; fail "symlinked source: no refusal message naming ./Extra.lean"; }
pass "symlinked source: exit 1 with the refusal message naming the link"
[ -e "$r/proj/.lake/build/MARKER" ] || fail "symlinked source: proj's build directory was removed"
pass "symlinked source: nothing was removed"

# 5a. More sources than one argument list can hold: empty .lean files with
# 200-character names under proj/Padding, enough that their paths alone
# exceed ARG_MAX (and at least 1 MiB), plus Padding/Unused.lean holding an
# unused private theorem with sorry. Nothing builds Padding, and the report
# still matches and holds no sorryAx, so only the source search can catch
# it. The files are made here, never committed.
fixture argmax
r="$work/argmax"
pad_dir="$r/proj/Padding"
mkdir -p "$pad_dir"
arg_max=$(getconf ARG_MAX 2> /dev/null || echo 1048576)
[ "$arg_max" -ge 1048576 ] || arg_max=1048576
pad_count=$((arg_max / 200 + 100))
printf -v pad '%*s' 195 ''
pad=${pad// /p}
for ((i = 0; i < pad_count; i++)); do
  printf -v idx '%05d' "$i"
  : > "$pad_dir/$pad$idx.lean"
done
printf '%s\n' 'private theorem Padding.unused : 2 + 2 = 4 := sorry' > "$pad_dir/Unused.lean"
run_gate argmax
[ "$STATUS" -eq 1 ] || { show; fail "many sources: want exit 1, got $STATUS"; }
grep -q 'FAIL: sorry or admit in the sources' "$ERR" ||
  { show; fail "many sources: the source search did not catch it"; }
pass "many sources: $pad_count padding files, the sorry is still caught"

# 5b. A .lean file two directories down, outside any library, holding a
# sorry: the recursive search reaches it.
fixture nested
r="$work/nested"
mkdir -p "$r/proj/Notes/Deep"
printf '%s\n' 'private theorem Notes.nested : 2 + 2 = 4 := sorry' > "$r/proj/Notes/Deep/Nested.lean"
run_gate nested
[ "$STATUS" -eq 1 ] || { show; fail "nested sorry: want exit 1, got $STATUS"; }
grep -q 'FAIL: sorry or admit in the sources' "$ERR" ||
  { show; fail "nested sorry: the source search did not catch it"; }
pass "nested sorry: caught two directories down"

echo "test-clean: OK ($checks checks)"
