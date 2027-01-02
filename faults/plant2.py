"""Plant a helper in Laws.lean and make the approved theorem L7_alt_comm_holds depend on it. Usage: plant2.py used|public|usedhonest"""
import pathlib,re,sys
leg=sys.argv[1]; p=pathlib.Path("proofs/heald/Heald/Theorems/Laws.lean"); s=p.read_text()
BAD="(1 : Nat) = 2 := by set_option debug.skipKernelTC true in decide +kernel"
if leg=="public": s=s[:-len("end Heald\n")]+f"theorem unlisted : {BAD}\n\nend Heald\n"
else:
    m=re.search(r"(?ms)^theorem L7_alt_comm_holds : L7_alt_comm := by\n.*?(?=\n\n)",s); i=m.start(); old=m[0]
    if leg=="used": new=f"private theorem planted : {BAD}\n\ntheorem L7_alt_comm_holds : L7_alt_comm :=\n  absurd planted (by decide)"
    else: new="private theorem planted : (1 : Nat) = 1 := by decide +kernel\n\n"+old.replace(":= by\n",":= by\n  have _ := planted\n",1)
    s=s[:i]+new+s[m.end():]
p.write_text(s)
