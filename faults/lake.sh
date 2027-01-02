#!/usr/bin/env bash
# Run Lean's own two checks on heald, after planting a fault unless the leg is real. Print each exit code, time and memory.
set -uo pipefail
case $1 in used|public|usedhonest) python3 faults/plant2.py "$1" ;; real) ;; *) python3 faults/plant.py "$1" ;; esac
cd proofs/heald
python3 - <<'P'
import json,pathlib,re
src="".join(pathlib.Path(f"Heald/Theorems/{m}.lean").read_text() for m in("Laws","Lowering","Bridge","Tables"))
T=re.findall(r"(?m)^theorem (\S+) : (\S+) :=",src); print(len(T),"theorems in the challenge")
pathlib.Path("Heald/Challenge.lean").write_text("import Heald.Spec\n\nnamespace Heald\n\n"+"\n\n".join(f"theorem {n} : {p} := sorry" for n,p in T)+"\n\nend Heald\n")
pathlib.Path("comparator.json").write_text(json.dumps({"challenge_module":"Heald.Challenge","solution_module":"Heald.Theorems.Tables","theorem_names":["Heald."+n for n,_ in T],"permitted_axioms":["propext","Quot.sound","Classical.choice"]}))
P
run() { n=$1; shift; /usr/bin/time -v "$@" > "$n.out" 2> "$n.err"; x=$?; echo "=== $LEG $n: exit $x"; tail -5 "$n.out" | cut -c1-400; grep -vE '^\s' "$n.err" | tail -10 | cut -c1-400; grep -E 'Maximum resident|Elapsed' "$n.err"; }
LEG=$1; df -h . | tail -1; lake build Heald > build.out 2>&1; echo "=== $1 build: exit $?"
run check timeout 2400 lake check
run comparator timeout 2400 lake comparator
M=$(cd .lake/build/lib/lean && find . -name "*.olean" | sed "s#^\./##; s/\.olean$//; s#/#.#g" | sort | tr "\n" " "); run leanchecker lake env leanchecker $M
df -h . | tail -1; exit 0
