import Heald.Analysis

open Heald

namespace Runner.Kernel

/-- The fixture `tail`: S is a R, and R is empty or b. -/
def tail : Grammar Char Char Nat :=
  ⟨0, [("S", .seq (fun _ _ => 0) (.term {'a'} fun _ => 0) (.ref 0 "R")),
    ("R", .alt [.pure 0, .term {'b'} fun _ => 0])], "S"⟩

/-- The fixture `duplicate`: S is a, and again S is b. -/
def duplicate : Grammar Char Char Nat :=
  ⟨0, [("S", .term {'a'} fun _ => 0), ("S", .term {'b'} fun _ => 0)], "S"⟩

theorem tail_nullable : (nullableTable (lower tail)).map (·.2) =
    [false, false, true, true, true, false] := by decide

theorem tail_first : (firstTable (lower tail)).map (·.2) =
    [{'a'}, {'a'}, {'b'}, {'b'}, ∅, {'b'}] := by decide

theorem tail_follow : (followTable (lower tail)).map (·.2) =
    [{none}, {none, some 'b'}, {none}, {none}, {none}, {none}] := by decide

theorem tail_items : (itemsTable (lower tail)).map (·.2) =
    [[.cls {'a'}], [.cls {'a'}], [.cls {'b'}], [.cls {'b'}], [], [.cls {'b'}]] := by decide

theorem duplicate_nullable : (nullableTable (lower duplicate)).map (·.2) =
    [false, false] := by decide

theorem duplicate_first : (firstTable (lower duplicate)).map (·.2) =
    [{'a'}, {'b'}] := by decide

theorem duplicate_follow : (followTable (lower duplicate)).map (·.2) =
    [{none}, {none}] := by decide

theorem duplicate_items : (itemsTable (lower duplicate)).map (·.2) =
    [[.cls {'a'}], [.cls {'b'}]] := by decide

end Runner.Kernel
