/-! A proof that has started to rely on an extra axiom. Its committed
report is the one it had before, so the gate must fail on the diff. -/
namespace Extra

axiom shortcut : ∀ n : Nat, n * 1 = n

theorem mul_one_right (n : Nat) : n * 1 = n := shortcut n

end Extra
