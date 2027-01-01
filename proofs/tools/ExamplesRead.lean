/- Audit the kept examples first, then every other declaration in the probe.
   This also catches an unused helper that depends on a forbidden axiom. -/
RUNMARK_read_examples
  let allowed := [``propext, ``Classical.choice, ``Quot.sound]
  let own := (← Lean.getEnv).constants.map₂.toList
  let (kept, others) := own.partition (fun (name, _) => name.getPrefix == `RUNMARK)
  for (name, info) in kept ++ others do
    if info matches .axiomInfo _ then throwError "examples: {name} is an axiom"
    let forbidden := (← Lean.Elab.Command.liftCoreM (Lean.collectAxioms name)).filter (· ∉ allowed)
    unless forbidden.isEmpty do throwError "examples: {name} depends on {forbidden}"
  Lean.logInfo m!"RUNMARK examples: OK: {kept.length}"
