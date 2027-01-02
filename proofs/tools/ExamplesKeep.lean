/- The probe appends this helper and a witness file to its proof module.
   RUNMARK gives the kept definitions and audit command names unique to the run.
   Before elaboration, the scan permits only the listed syntax. This excludes
   commands and tactics such as `#eval` and `run_tac` that execute code directly.
   The scan permits only `open Classical in` and rejects `namespace` so witnesses
   cannot activate scoped syntax outside the scan's parser context. After `end`,
   only the audit may follow, so witnesses cannot declare names outside `Heald`.
   The scan requires the parsed name of each theorem, def and abbrev to be one
   plain word to prevent collisions with compiled library names.
   Even allowed syntax can ask Lean to run a definition, for example when a
   function has an automatic argument. The elaborator marks each def, abbrev
   and example noncomputable to keep Lean from compiling the file's definitions.
   Lean can still find library code already compiled under a matching name.
   The name rule prevents those collisions. LEAN_ABORT_ON_PANIC=1 stops Lean at
   its first PANIC so an internal error cannot end with a successful status.
   The audit rejects forbidden axioms in examples and other probe declarations.
   Lean drops a declaration without an error when the error's message contains
   a synthetic sorry, and the audit cannot see a declaration that is not there.
   So after each theorem, def, abbrev and example, the elaborator asks the
   kernel's environment whether Lean added it, and exits with an error if not.
   It refuses a name that exists before the declaration, which would count as
   added.
   Reviewers check for weakened statements, false comments, dossier rows without
   supporting examples, and code that Lean can run through allowed syntax. -/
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

private def isPlainWitnessName : Lean.Name → Bool
  | .str .anonymous word =>
    !word.isEmpty && !word.startsWith "_" &&
      word.toList.all fun character =>
        character.isAlphanum || character == '_' || character == '\'' ||
          (character >= '₀' && character <= '₉')
  | _ => false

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
      let declaration := command[1]
      unless [``Command.example, ``Command.theorem, ``Command.definition,
          ``Command.abbrev].contains declaration.getKind do refuse declaration
      unless declaration.isOfKind ``Command.example do
        -- The declId node holds the parsed identifier and optional universe parameters.
        let identifier := declaration[1][0]
        unless isPlainWitnessName identifier.getId do
          stop identifier s!"the name {identifier.getId} is not one plain word"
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
  unless isExample || [``Command.theorem, ``Command.definition, ``Command.abbrev].contains decl.getKind do
    throwUnsupportedSyntax
  let stop (reason : String) : CommandElabM Unit := do
    let line := ((← getFileMap).toPosition ((stx.getPos?).getD 0)).line
    let log ← IO.getStderr
    log.putStrLn s!"line {line}: examples: {reason}"
    log.flush
    IO.Process.exit 1
  -- The compute modifier occupies slot 4, including when it is `meta`.
  let noncomputableModifier := mkNullNode #[mkNode ``Command.noncomputable
    #[mkAtomFrom decl[0] "noncomputable"]]
  let rewritten := if decl.isOfKind ``Command.theorem then stx
    else stx.setArg 0 (modifiers.setArg 4 noncomputableModifier)
  let (rewritten, shortName) := if isExample then
      let name := `_root_ ++ `RUNMARK ++ .mkSimple s!"example_{(decl.getPos?.getD 0).byteIdx}"
      (rewritten.setArg 1 (mkNode ``Command.definition #[mkAtomFrom decl[0] "def ",
        mkNode ``Command.declId #[mkIdentFrom decl name, mkNullNode], decl[1], decl[2], mkNullNode]),
        name)
    else (rewritten, decl[1][0].getId)
  -- Name the declaration as Lean does: `_root_` leaves the namespace, and
  -- `private` (slot 2) makes a private name.
  let namespace_ ← getCurrNamespace
  let env ← getEnv
  let fullName := if (`_root_).isPrefixOf shortName then shortName.replacePrefix `_root_ .anonymous
    else namespace_ ++ shortName
  let declName := if modifiers[2][0].isOfKind ``Command.private then mkPrivateName env fullName
    else fullName
  -- A name that is already there would count as added below.
  if env.contains declName then stop s!"the name {declName} is already declared"
  -- Lean drops a declaration without reporting the error when the message
  -- contains a synthetic sorry, and an error there ends elabDeclaration by an
  -- exception. The environment of getEnv lists a theorem before the kernel
  -- has checked it, so ask the kernel's environment.
  withLogging (elabDeclaration rewritten)
  unless (((← getEnv).checked.get).find? declName).isSome do
    stop "Lean did not add this declaration"

RUNMARK_refuse_other_commands
