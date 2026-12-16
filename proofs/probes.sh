#!/bin/sh
# Runs Lean probes, at most four at a time (task T02g, ruling C1).
#
#   sh proofs/probes.sh <prefix>
#
# It reads lines of three words from its standard input: a probe's name,
# its file under $TMPDIR, and its root under $TMPDIR, or `-` for none.
# These are the lines `--probes` prints for the functions and controls
# stages; the identity and command stages write the same lines. For each
# line it runs `lake env lean` in proofs/heald, with `--root` when there is
# one, and writes the output to $TMPDIR/<prefix>-<name>.log and the exit
# status to $TMPDIR/<prefix>-<name>.status. One probe's failure stops no
# other: each run records its status and exits 0. Before it reads its input
# it removes every $TMPDIR/<prefix>-*.status, and exits 2 if one remains.
#
# `xargs -P` sets the limit, one line to a run (`-L 1`); no queue or
# semaphore is written here. The script returns after every probe has
# ended, and exits nonzero if xargs itself fails, including on a line that
# is not three words (its run exits 255, which stops xargs) or a status
# that cannot be written. A caller reads each status from its file, and
# counts a probe whose file is missing or holds anything but a number as
# failed.
set -u

# The most probes that run at once. On the owner's laptop (10 cores, 16 GB)
# every probe at once ran memory out on 2026-12-16; limits from 3 to 8 took
# about the same time.
limit=4

[ $# = 1 ] && [ -n "$1" ] || { echo "proofs: FAIL: usage: sh proofs/probes.sh <prefix>" >&2; exit 2; }
[ -n "${TMPDIR:-}" ] && [ -d "$TMPDIR" ] || { echo "proofs: FAIL: probes.sh needs TMPDIR, an existing directory" >&2; exit 2; }

# Before it reads any line, remove every $TMPDIR/<prefix>-*.status, whatever
# the input lists (review mxq8zn56-a1te68 F1). A caller judges its probes
# from its own lists, so a status left by an earlier run in a reused TMPDIR
# would stand for a probe this run never started. Here no caller can forget.
rm -f "$TMPDIR/$1"-*.status || { echo "proofs: FAIL: probes.sh: a stale $1 status could not be removed" >&2; exit 2; }
for stale in "$TMPDIR/$1"-*.status; do
  if [ -e "$stale" ] || [ -L "$stale" ]; then
    echo "proofs: FAIL: probes.sh: the stale $1 status $stale could not be removed" >&2
    exit 2
  fi
done

cd "$(dirname "$0")/heald" || { echo "proofs: FAIL: probes.sh cannot enter proofs/heald" >&2; exit 2; }

xargs -L 1 -P "$limit" sh -c '
  [ $# = 4 ] || { echo "proofs: FAIL: probes.sh: a probe line is not three words: $*" >&2; exit 255; }
  prefix=$1 name=$2 file=$3 root=$4
  if [ "$root" = - ]; then
    lake env lean "$TMPDIR/$file"
  else
    lake env lean "--root=$TMPDIR/$root" "$TMPDIR/$file"
  fi >"$TMPDIR/$prefix-$name.log" 2>&1
  echo "$?" >"$TMPDIR/$prefix-$name.status"
' probes "$1"
