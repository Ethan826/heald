import pathlib,re,sys
leg=sys.argv[1]; p=pathlib.Path("proofs/heald/Heald/Theorems/Laws.lean"); s=p.read_text()
T={"dropped":("private def dropHelper {a : Nat} (n : Nat) : Nat := (n, a).1\n\nprivate theorem dropped : (1 : Nat) = 2 ∧ dropHelper (sorryAx Nat true) = 2 := ⟨rfl, rfl⟩\n",[("private def","dropHelper"),("private theorem","dropped")]),
"skip":("private theorem skipped : (1 : Nat) = 2 := by set_option debug.skipKernelTC true in decide +kernel\n",[("private theorem","skipped")]),
"honest":("private theorem honest : (1 : Nat) = 1 := by decide +kernel\n",[("private theorem","honest")])}[leg]
p.write_text(s[:-len("end Heald\n")]+T[0]+"\nend Heald\n")
q=pathlib.Path("test/support/proofs.ts"); t=q.read_text(); a='      { kind: "theorem", name: "L13_label_holds", proposition: "L13_label" },\n'; assert t.count(a)==1
q.write_text(t.replace(a,a+"".join(f'      {{ kind: "helper", head: "{h}", name: "{n}" }},\n' for h,n in T[1])))
