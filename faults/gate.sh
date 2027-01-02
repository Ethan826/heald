#!/usr/bin/env bash
# Plant the false helper, list it as an honest helper would be, and run heald's whole gate. The second run counts, since the first one
# writes the stored parse of Laws.lean.
set -uo pipefail
python3 faults/plant2.py used
python3 - <<'P'
import pathlib
q=pathlib.Path("test/support/proofs.ts"); t=q.read_text(); a='      { kind: "theorem", name: "L7_alt_comm_holds", proposition: "L7_alt_comm" },\n'; assert t.count(a)==1
q.write_text(t.replace(a,'      { kind: "helper", head: "private theorem", name: "planted" },\n'+a))
P
rm test/docs/fixtures/boundary/parsed/Theorems_Laws.json
for i in 1 2; do bun run proofs > "run$i.out" 2>&1; x=$?; echo "=== gate run $i: exit $x"; grep -nE 'proofs: FAIL|not approved|no owner|not in|missing|generated' "run$i.out" | grep -vE 'FAIL: (the examples stage|examples: )|PASS|OK' | cut -c1-500 | head -14; tail -2 "run$i.out"; done
exit 0
