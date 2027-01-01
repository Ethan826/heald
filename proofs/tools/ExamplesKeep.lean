/- The probe appends this helper and a witness file to its proof module.
   RUNMARK gives the kept definitions and audit command names unique to the run.
   The scan checks every parsed witness command before elaboration. It rejects
   unlisted syntax, including tactics that evaluate terms and `where` or
   `let rec` helpers. The elaborator makes witness definitions, abbreviations
   and kept examples noncomputable so Lean does not compile those declarations.
   The scan does not see code evaluated through syntax that it accepts. -/
set_option linter.defProp false
set_option stderrAsMessages false

syntax (name := RUNMARK_read) "RUNMARK_read_examples" doSeq : command
macro_rules
  | `(RUNMARK_read_examples $body:doSeq) => `(run_cmd $body:doSeq)

-- Syntax nodes from the five dossier witnesses.
-- Every addition needs review, including whether a tactic of that kind can run a term.
private def witnessSyntaxKinds : List Lean.Name := [
    `Lean.Parser.Command.abbrev,
    `Lean.Parser.Command.declId,
    `Lean.Parser.Command.declModifiers,
    `Lean.Parser.Command.declSig,
    `Lean.Parser.Command.declValEqns,
    `Lean.Parser.Command.declValSimple,
    `Lean.Parser.Command.declaration,
    `Lean.Parser.Command.definition,
    `Lean.Parser.Command.docComment,
    `Lean.Parser.Command.end,
    `Lean.Parser.Command.example,
    `Lean.Parser.Command.in,
    `Lean.Parser.Command.moduleDoc,
    `Lean.Parser.Command.open,
    `Lean.Parser.Command.openSimple,
    `Lean.Parser.Command.optDeclSig,
    `Lean.Parser.Command.printAxioms,
    `Lean.Parser.Command.private,
    `Lean.Parser.Command.theorem,
    `Lean.Parser.Tactic.cases,
    `Lean.Parser.Tactic.configItem,
    `Lean.Parser.Tactic.constructor,
    `Lean.Parser.Tactic.decide,
    `Lean.Parser.Tactic.elimTarget,
    `Lean.Parser.Tactic.exact,
    `Lean.Parser.Tactic.inductionAlt,
    `Lean.Parser.Tactic.inductionAltLHS,
    `Lean.Parser.Tactic.inductionAlts,
    `Lean.Parser.Tactic.injection,
    `Lean.Parser.Tactic.intro,
    `Lean.Parser.Tactic.location,
    `Lean.Parser.Tactic.locationHyp,
    `Lean.Parser.Tactic.locationWildcard,
    `Lean.Parser.Tactic.match,
    `Lean.Parser.Tactic.obtain,
    `Lean.Parser.Tactic.optConfig,
    `Lean.Parser.Tactic.posConfigItem,
    `Lean.Parser.Tactic.rcases,
    `Lean.Parser.Tactic.rcasesPat.clear,
    `Lean.Parser.Tactic.rcasesPat.ignore,
    `Lean.Parser.Tactic.rcasesPat.one,
    `Lean.Parser.Tactic.rcasesPat.tuple,
    `Lean.Parser.Tactic.rcasesPatLo,
    `Lean.Parser.Tactic.rcasesPatMed,
    `Lean.Parser.Tactic.refine,
    `Lean.Parser.Tactic.revert,
    `Lean.Parser.Tactic.rintro,
    `Lean.Parser.Tactic.rintroPat.one,
    `Lean.Parser.Tactic.rwRule,
    `Lean.Parser.Tactic.rwRuleSeq,
    `Lean.Parser.Tactic.rwSeq,
    `Lean.Parser.Tactic.simp,
    `Lean.Parser.Tactic.simpAll,
    `Lean.Parser.Tactic.simpLemma,
    `Lean.Parser.Tactic.simpa,
    `Lean.Parser.Tactic.simpaArgsRest,
    `Lean.Parser.Tactic.subst,
    `Lean.Parser.Tactic.tacticHave__,
    `Lean.Parser.Tactic.tacticRfl,
    `Lean.Parser.Tactic.tacticSeq,
    `Lean.Parser.Tactic.tacticSeq1Indented,
    `Lean.Parser.Tactic.unfold,
    `Lean.Parser.Tactic.«tactic_<;>_»,
    `Lean.Parser.Term.anonymousCtor,
    `Lean.Parser.Term.app,
    `Lean.Parser.Term.arrow,
    `Lean.Parser.Term.basicFun,
    `Lean.Parser.Term.byTactic,
    `Lean.Parser.Term.cdot,
    `Lean.Parser.Term.dotIdent,
    `Lean.Parser.Term.explicitBinder,
    `Lean.Parser.Term.forall,
    `Lean.Parser.Term.fun,
    `Lean.Parser.Term.hole,
    `Lean.Parser.Term.hygienicLParen,
    `Lean.Parser.Term.implicitBinder,
    `Lean.Parser.Term.letConfig,
    `Lean.Parser.Term.letDecl,
    `Lean.Parser.Term.letId,
    `Lean.Parser.Term.letIdDecl,
    `Lean.Parser.Term.match,
    `Lean.Parser.Term.matchAlt,
    `Lean.Parser.Term.matchAlts,
    `Lean.Parser.Term.matchAltsWhereDecls,
    `Lean.Parser.Term.matchDiscr,
    `Lean.Parser.Term.namedArgument,
    `Lean.Parser.Term.optEllipsis,
    `Lean.Parser.Term.paren,
    `Lean.Parser.Term.proj,
    `Lean.Parser.Term.structInst,
    `Lean.Parser.Term.structInstField,
    `Lean.Parser.Term.structInstFieldDef,
    `Lean.Parser.Term.structInstFields,
    `Lean.Parser.Term.structInstLVal,
    `Lean.Parser.Term.subst,
    `Lean.Parser.Term.syntheticHole,
    `Lean.Parser.Term.tuple,
    `Lean.Parser.Term.typeAscription,
    `Lean.Parser.Term.typeSpec,
    `Lean.Parser.Termination.suffix,
    `Lean.binderIdent,
    `Lean.cdot,
    `Lean.cdotTk,
    `Lean.explicitBinders,
    `Lean.unbracketedExplicitBinders,
    `Lean.«term_Matches_|»,
    `List.«term_<+:_»,
    `char,
    `choice,
    `fieldIdx,
    `group,
    `hygieneInfo,
    `null,
    `num,
    `str,
    `termIfThenElse,
    `«tacticBy_cases_:_»,
    `«term[_]»,
    `«term_++_»,
    `«term_+_»,
    `«term_::_»,
    `«term_=_»,
    `«term_×_»,
    `«term_∈_»,
    `«term_∉_»,
    `«term_∧_»,
    `«term_∨_»,
    `«term_≠_»,
    `«term_≤_»,
    `«term{_}»,
    `«term¬_»,
    `«term∃_,_»,
    `«term∅»
  ]

/- Parse through the audit before elaborating any witness command. Lean can
   continue after an error, so a refusal here exits the process. -/
open Lean Elab Command Parser in
elab mark:"RUNMARK_refuse_other_commands" : command => do
  let stop {α} (part : Syntax) (reason : String) : CommandElabM α := do
    let line := ((← getFileMap).toPosition ((part.getPos?).getD 0)).line
    -- The option above keeps stderr out of Lean's buffered messages.
    let log ← IO.getStderr
    log.putStrLn s!"line {line}: examples: {reason}"
    log.flush
    IO.Process.exit 1
  let refuse {α} (part : Syntax) : CommandElabM α := stop part s!"{part.getKind} is not allowed"
  let input := mkInputContext (← getFileMap).source (← getFileName)
  let context := {
    env := ← getEnv, options := ← getOptions, currNamespace := ← getCurrNamespace, openDecls := ← getOpenDecls }
  let mut state : ModuleParserState := { pos := (mark.getTailPos?).getD 0 }
  let mut auditSeen := false
  let mut witnessEnded := false
  repeat
    let (whole, next, messages) := parseCommand input context state {}
    if messages.hasErrors then stop whole "the file does not parse"
    if whole.isOfKind ``Command.eoi then
      unless auditSeen do stop whole "the audit command is missing"
      break
    if auditSeen then stop whole "the audit command must be last"
    state := next
    if whole.isOfKind ``RUNMARK_read then
      auditSeen := true
      continue
    if witnessEnded then stop whole s!"{whole.getKind} is not allowed after end"
    -- Opening or entering a namespace can activate syntax that this fixed
    -- parser context would miss in later commands. Permit only `open Classical in`.
    let mut command := whole
    while command.isOfKind ``Command.in do
      let opening := command[0]
      unless opening.isOfKind ``Command.open do refuse opening
      let names := opening[1][0]
      unless opening[1].isOfKind ``Command.openSimple && names.getNumArgs == 1 &&
          names[0].getId == `Classical do refuse opening
      command := command[2]
    unless [``Command.declaration, ``Command.moduleDoc, ``Command.end,
        ``Command.printAxioms].contains command.getKind do refuse command
    if command.isOfKind ``Command.end then witnessEnded := true
    if command.isOfKind ``Command.declaration then
      unless [``Command.example, ``Command.theorem, ``Command.definition,
          ``Command.abbrev].contains command[1].getKind do refuse command[1]
    for part in whole.topDown do
      if let .node _ kind _ := part then
        unless witnessSyntaxKinds.contains kind do refuse part
        -- Only +kernel is used by the witnesses. This also excludes +native.
        if kind == `Lean.Parser.Tactic.posConfigItem && part[1].getId != `kernel then refuse part

-- Install the hook after the probe's own elaborator definitions.
open Lean Elab Command Parser in
@[command_elab Lean.Parser.Command.declaration] def keepExample : CommandElab := fun stx => do
  let decl := stx[1]
  let modifiers := stx[0]
  let isExample := decl.isOfKind ``Command.example
  unless isExample || [``Command.definition, ``Command.abbrev].contains decl.getKind do
    throwUnsupportedSyntax
  let computeKind := modifiers[4][0]
  unless isExample || !computeKind.isOfKind ``Command.noncomputable do
    throwUnsupportedSyntax
  -- The compute modifier occupies slot 4, including when it is `meta`.
  let noncomputableModifier := mkNullNode #[mkNode ``Command.noncomputable
    #[mkAtomFrom decl[0] "noncomputable"]]
  let rewritten := stx.setArg 0 (modifiers.setArg 4 noncomputableModifier)
  if isExample then
    let name := `_root_ ++ `RUNMARK ++ .mkSimple s!"example_{(decl.getPos?.getD 0).byteIdx}"
    elabCommand (rewritten.setArg 1 (mkNode ``Command.definition #[mkAtomFrom decl[0] "def ",
      mkNode ``Command.declId #[mkIdentFrom decl name, mkNullNode], decl[1], decl[2], mkNullNode]))
  else
    elabCommand rewritten

RUNMARK_refuse_other_commands
