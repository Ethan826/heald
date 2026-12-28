// The proof modules of proofs/heald, in import order (task P-a0, rulings
// C1 and C3). This file imports nothing, so that every support file may
// read it without a cycle (ruling R5).
//
// A proof module is a file directly under proofs/heald/Heald/Theorems that
// this table names. Each entry gives the module, its imports, and its
// declarations in file order: each listed theorem with the proposition of
// Heald/Spec.lean it proves, and each helper by its head, such as `private
// theorem mem_alt`. A helper is a `private theorem`, `private def` or
// `private inductive`; nothing else may stand in a proof module. A
// helper's head may give universe binders right after its name, as
// `private theorem aux.{u}` (review mxqngnxn-l8y1ks F3). A name in the
// table is dotted parts of ASCII letters, digits, `_`, `'`, `?`, `!` and
// subscript digits (ruling R16). A proof module holds no attribute at
// all: the characters `@[` anywhere in its raw text, comments and literals
// included, are refused, on a nested `where` or `let rec` declaration too
// (rulings R12 and R15).
//
// proofs/tools/Identity.lean keeps its own list of the same modules and
// theorems, apart from this one, so that one mistake does not hide in both
// (ruling C1). Its list names no helper: the identity check judges a helper
// by the constants Lean built for it (ruling C2), and the command check
// judges it by its source against this table (ruling C3).

/** A theorem a proof module proves, and the proposition of Heald/Spec.lean it proves, both under `Heald`. */
export interface ListedTheorem {
  readonly kind: "theorem"
  readonly name: string
  readonly proposition: string
}

/** The heads a helper may have (ruling C3). */
export const helperHeads = ["private theorem", "private def", "private inductive"] as const

/** A helper of a proof module: its head and its name under `Heald`. */
export interface Helper {
  readonly kind: "helper"
  readonly head: (typeof helperHeads)[number]
  readonly name: string
}

/** One declaration of a proof module. */
export type ProofDeclaration = ListedTheorem | Helper

/** One proof module: its module name, its imports, in order, and its declarations, in file order. */
export interface ProofModule {
  readonly module: string
  readonly imports: ReadonlyArray<string>
  readonly declarations: ReadonlyArray<ProofDeclaration>
}

/** The proof modules, in import order. */
export const proofModules: ReadonlyArray<ProofModule> = [
  {
    module: "Heald.Theorems.Laws",
    imports: ["Heald.Spec"],
    declarations: [
      { kind: "helper", head: "private theorem", name: "mem_alt" },
      { kind: "theorem", name: "L7_alt_comm_holds", proposition: "L7_alt_comm" },
      { kind: "theorem", name: "L9_alt_unit_holds", proposition: "L9_alt_unit" },
      { kind: "theorem", name: "L13_label_holds", proposition: "L13_label" },
    ],
  },
  {
    module: "Heald.Theorems.Lowering",
    imports: ["Heald.Theorems.Laws"],
    declarations: [
      { kind: "helper", head: "private theorem", name: "lower_rule" },
      { kind: "helper", head: "private theorem", name: "lower_path" },
      { kind: "helper", head: "private theorem", name: "child_eq" },
      { kind: "helper", head: "private theorem", name: "not_child" },
      { kind: "helper", head: "private theorem", name: "lower_nodup" },
      { kind: "helper", head: "private theorem", name: "rules_nodup" },
      { kind: "theorem", name: "G3_lower_wf_holds", proposition: "G3_lower_wf" },
      { kind: "helper", head: "private theorem", name: "shape_iff" },
      { kind: "helper", head: "private theorem", name: "lookup_mem" },
      { kind: "helper", head: "private theorem", name: "lookup_of_mem" },
      { kind: "helper", head: "private def", name: "At" },
      { kind: "helper", head: "private theorem", name: "at_root" },
      { kind: "helper", head: "private theorem", name: "alts_sub" },
      { kind: "helper", head: "private theorem", name: "root_mem" },
      { kind: "helper", head: "private theorem", name: "lower_closed" },
      { kind: "helper", head: "private theorem", name: "root_of_lookup" },
      { kind: "theorem", name: "G3c_lower_closed_holds", proposition: "G3c_lower_closed" },
      { kind: "helper", head: "private theorem", name: "no_shape" },
      { kind: "helper", head: "private theorem", name: "lower_at" },
      { kind: "theorem", name: "G2_lower_holds", proposition: "G2_lower" },
    ],
  },
  {
    module: "Heald.Theorems.Bridge",
    imports: ["Heald.Theorems.Lowering"],
    declarations: [
      { kind: "helper", head: "private theorem", name: "mem_rules" },
      { kind: "helper", head: "private theorem", name: "mem_of_shape" },
      { kind: "helper", head: "private theorem", name: "shape_of_mem" },
      { kind: "helper", head: "private theorem", name: "rule_mem" },
      { kind: "helper", head: "private theorem", name: "rule_step" },
      { kind: "helper", head: "private theorem", name: "derives_append" },
      { kind: "helper", head: "private theorem", name: "derives_of_valid" },
      { kind: "helper", head: "private inductive", name: "Forest" },
      { kind: "helper", head: "private theorem", name: "forest_append" },
      { kind: "helper", head: "private theorem", name: "forest_tokens" },
      { kind: "helper", head: "private theorem", name: "forest_one" },
      { kind: "helper", head: "private theorem", name: "forest_two" },
      { kind: "helper", head: "private theorem", name: "valid_star" },
      { kind: "helper", head: "private theorem", name: "valid_of_rule" },
      { kind: "helper", head: "private theorem", name: "forest_back" },
      { kind: "helper", head: "private theorem", name: "forest_of_derives" },
      { kind: "helper", head: "private theorem", name: "valid_of_derives" },
      { kind: "theorem", name: "G1_bridge_holds", proposition: "G1_bridge" },
      { kind: "theorem", name: "G1_language_holds", proposition: "G1_language" },
      { kind: "helper", head: "private def", name: "Realizable" },
      { kind: "helper", head: "private theorem", name: "output_realized" },
      { kind: "helper", head: "private theorem", name: "realizable_step" },
      { kind: "helper", head: "private theorem", name: "tokens_of" },
      { kind: "helper", head: "private theorem", name: "realizable_of_derives" },
      { kind: "theorem", name: "G4_lift_holds", proposition: "G4_lift" },
    ],
  },
  {
    module: "Heald.Theorems.Tables",
    imports: ["Heald.Theorems.Bridge"],
    declarations: [
      { kind: "helper", head: "private theorem", name: "iterate_eq" },
      { kind: "helper", head: "private theorem", name: "chain_stops" },
      { kind: "helper", head: "private theorem", name: "valueAt_map" },
      { kind: "helper", head: "private theorem", name: "valueAt_absent" },
      { kind: "helper", head: "private def", name: "Grows" },
      { kind: "helper", head: "private def", name: "roundOf" },
      { kind: "helper", head: "private def", name: "tableOf" },
      { kind: "helper", head: "private theorem", name: "blank_valueAt" },
      { kind: "helper", head: "private theorem", name: "fixed" },
      { kind: "helper", head: "private theorem", name: "table_eq" },
      { kind: "helper", head: "private theorem", name: "row_eq" },
      { kind: "helper", head: "private theorem", name: "least" },
      { kind: "helper", head: "private def", name: "kindShape" },
      { kind: "helper", head: "private def", name: "kindForm" },
      { kind: "helper", head: "private theorem", name: "rules_kindForm" },
      { kind: "helper", head: "private theorem", name: "mem_prods" },
      { kind: "helper", head: "private theorem", name: "lhs_of_mem" },
      { kind: "helper", head: "private inductive", name: "Form" },
      { kind: "helper", head: "private theorem", name: "form_of_mem" },
      { kind: "helper", head: "private inductive", name: "Word" },
      { kind: "helper", head: "private theorem", name: "rule_of_prod" },
      { kind: "helper", head: "private theorem", name: "step_of_prod" },
      { kind: "helper", head: "private theorem", name: "derives_of_word" },
      { kind: "helper", head: "private theorem", name: "prod_of_shape" },
      { kind: "helper", head: "private theorem", name: "word_of_valid" },
      { kind: "helper", head: "private theorem", name: "word_iff" },
      { kind: "helper", head: "private theorem", name: "grows_bool" },
      { kind: "helper", head: "private theorem", name: "seqNullable_iff" },
      { kind: "helper", head: "private theorem", name: "seqProductive_iff" },
      { kind: "helper", head: "private def", name: "nullableRow" },
      { kind: "helper", head: "private theorem", name: "nullable_grows" },
      { kind: "helper", head: "private def", name: "productiveRow" },
      { kind: "helper", head: "private theorem", name: "productive_grows" },
      { kind: "helper", head: "private theorem", name: "nullable_eq" },
      { kind: "helper", head: "private theorem", name: "productive_eq" },
      { kind: "helper", head: "private theorem", name: "nullable_of_prod" },
      { kind: "helper", head: "private theorem", name: "productive_of_prod" },
      { kind: "helper", head: "private theorem", name: "nullable_iff" },
      { kind: "theorem", name: "A1_nullable_holds", proposition: "A1_nullable" },
      { kind: "theorem", name: "A2_productive_holds", proposition: "A2_productive" },
      { kind: "helper", head: "private theorem", name: "names_iff" },
      { kind: "helper", head: "private def", name: "reachableRow" },
      { kind: "helper", head: "private theorem", name: "reachable_grows" },
      { kind: "helper", head: "private theorem", name: "reachable_eq" },
      { kind: "helper", head: "private theorem", name: "reachable_row" },
      { kind: "helper", head: "private theorem", name: "reach_prod" },
      { kind: "helper", head: "private theorem", name: "prod_of_rule" },
      { kind: "theorem", name: "A2r_reachable_holds", proposition: "A2r_reachable" },
      { kind: "helper", head: "private theorem", name: "mem_firstRow" },
      { kind: "helper", head: "private theorem", name: "firstSeq_mono" },
      { kind: "helper", head: "private def", name: "firstRow" },
      { kind: "helper", head: "private theorem", name: "first_grows" },
      { kind: "helper", head: "private theorem", name: "first_eq" },
      { kind: "helper", head: "private theorem", name: "first_of_prod" },
      { kind: "theorem", name: "A3_first_complete_holds", proposition: "A3_first_complete" },
      { kind: "helper", head: "private theorem", name: "second_word" },
      { kind: "theorem", name: "A4_first_sound_holds", proposition: "A4_first_sound" },
      { kind: "helper", head: "private def", name: "loopForm" },
      { kind: "helper", head: "private theorem", name: "loop_dead" },
      { kind: "theorem", name: "A3n_first_needs_productive_holds", proposition: "A3n_first_needs_productive" },
      { kind: "theorem", name: "I1_index_holds", proposition: "I1_index" },
      { kind: "helper", head: "private def", name: "cover" },
      { kind: "helper", head: "private theorem", name: "mem_cover" },
      { kind: "helper", head: "private def", name: "kindsOf" },
      { kind: "helper", head: "private theorem", name: "mem_kindsOf" },
      { kind: "helper", head: "private def", name: "itemsRow" },
      { kind: "helper", head: "private theorem", name: "items_eq" },
      { kind: "helper", head: "private theorem", name: "rounds_keep" },
      { kind: "helper", head: "private theorem", name: "kind_itemsSeq" },
      { kind: "helper", head: "private def", name: "labelRow" },
      { kind: "helper", head: "private theorem", name: "label_grows" },
      { kind: "helper", head: "private theorem", name: "label_table" },
      { kind: "helper", head: "private theorem", name: "kinds_of_items" },
      { kind: "helper", head: "private def", name: "Shown" },
      { kind: "helper", head: "private theorem", name: "shown_itemsSeq" },
      { kind: "helper", head: "private theorem", name: "shown_items" },
      { kind: "theorem", name: "A7_items_holds", proposition: "A7_items" },
      { kind: "helper", head: "private def", name: "followRow" },
      { kind: "helper", head: "private theorem", name: "follow_eq" },
      { kind: "helper", head: "private theorem", name: "mem_gifts" },
      { kind: "helper", head: "private theorem", name: "mem_followOf" },
      { kind: "helper", head: "private theorem", name: "mem_followRow" },
      { kind: "helper", head: "private theorem", name: "follow_grows" },
      { kind: "helper", head: "private theorem", name: "mem_follow" },
      { kind: "helper", head: "private def", name: "Begins" },
      { kind: "helper", head: "private theorem", name: "begins_back" },
      { kind: "helper", head: "private theorem", name: "prod_of_rule_form" },
      { kind: "helper", head: "private theorem", name: "begins_rule" },
      { kind: "helper", head: "private theorem", name: "listed_of_derives" },
      { kind: "helper", head: "private theorem", name: "split_three" },
      { kind: "helper", head: "private theorem", name: "follow_in_prod" },
      { kind: "helper", head: "private theorem", name: "step_parts" },
      { kind: "helper", head: "private theorem", name: "follow_of_derives" },
      { kind: "helper", head: "private theorem", name: "word_of_form" },
      { kind: "helper", head: "private theorem", name: "followSpec_of_context" },
      { kind: "helper", head: "private theorem", name: "followSpec_inherit" },
      { kind: "theorem", name: "A5_follow_holds", proposition: "A5_follow" },
      { kind: "theorem", name: "I2_repeat_stops_holds", proposition: "I2_repeat_stops" },
      { kind: "helper", head: "private theorem", name: "mem_leftHeads" },
      { kind: "helper", head: "private theorem", name: "mem_leftCallsOf" },
      { kind: "helper", head: "private theorem", name: "listed_of_calls" },
      { kind: "helper", head: "private def", name: "reachRow" },
      { kind: "helper", head: "private theorem", name: "mem_reachRow" },
      { kind: "helper", head: "private theorem", name: "reach_grows" },
      { kind: "helper", head: "private theorem", name: "mem_leftReach" },
      { kind: "helper", head: "private theorem", name: "chainTo_snoc" },
      { kind: "helper", head: "private theorem", name: "transGen_of_chainTo" },
      { kind: "helper", head: "private def", name: "Trail" },
      { kind: "helper", head: "private theorem", name: "trail_step" },
      { kind: "helper", head: "private theorem", name: "mem_firsts" },
      { kind: "helper", head: "private def", name: "stepsOf" },
      { kind: "helper", head: "private theorem", name: "mem_stepsOf" },
      { kind: "helper", head: "private def", name: "nextOf" },
      { kind: "helper", head: "private theorem", name: "of_mem_nextOf" },
      { kind: "helper", head: "private theorem", name: "head_nextOf" },
      { kind: "helper", head: "private theorem", name: "go_succ" },
      { kind: "helper", head: "private theorem", name: "go_sound" },
      { kind: "helper", head: "private def", name: "Kept" },
      { kind: "helper", head: "private theorem", name: "go_complete" },
      { kind: "helper", head: "private theorem", name: "shortestCycle_sound" },
      { kind: "helper", head: "private theorem", name: "shortestCycle_complete" },
      { kind: "helper", head: "private theorem", name: "mem_leftCycles" },
      { kind: "theorem", name: "A6s_leftCycles_sound_holds", proposition: "A6s_leftCycles_sound" },
      { kind: "theorem", name: "A6c_leftCycles_cover_holds", proposition: "A6c_leftCycles_cover" },
      { kind: "theorem", name: "A6_leftCycles_none_holds", proposition: "A6_leftCycles_none" },
      { kind: "helper", head: "private theorem", name: "shape_listed" },
      { kind: "helper", head: "private theorem", name: "same_row" },
      { kind: "helper", head: "private theorem", name: "seqNullable_spec" },
      { kind: "helper", head: "private theorem", name: "firstSeq_spec" },
      { kind: "helper", head: "private theorem", name: "mem_predict" },
      { kind: "helper", head: "private theorem", name: "mem_conflictsOf" },
      { kind: "helper", head: "private theorem", name: "lower_parent" },
      { kind: "helper", head: "private theorem", name: "parent_listed" },
      { kind: "helper", head: "private theorem", name: "ref_root" },
      { kind: "helper", head: "private def", name: "nameFaults" },
      { kind: "helper", head: "private def", name: "structureFaults" },
      { kind: "helper", head: "private theorem", name: "check_eq" },
      { kind: "helper", head: "private theorem", name: "mem_nameFaults" },
      { kind: "helper", head: "private theorem", name: "names_sound" },
      { kind: "helper", head: "private theorem", name: "sound_form" },
      { kind: "helper", head: "private theorem", name: "mem_structureFaults" },
      { kind: "helper", head: "private theorem", name: "dead_reported" },
      { kind: "helper", head: "private theorem", name: "dead_iff" },
      { kind: "helper", head: "private theorem", name: "structure_sound" },
      { kind: "helper", head: "private theorem", name: "check_error" },
      { kind: "helper", head: "private theorem", name: "check_ok" },
      { kind: "helper", head: "private theorem", name: "conflict_reported" },
      { kind: "theorem", name: "H1_check_ok_holds", proposition: "H1_check_ok" },
      { kind: "theorem", name: "H1l_check_lowered_holds", proposition: "H1l_check_lowered" },
      { kind: "theorem", name: "H1c_check_closed_holds", proposition: "H1c_check_closed" },
      { kind: "theorem", name: "H2_refusals_hold_holds", proposition: "H2_refusals_hold" },
      { kind: "theorem", name: "H2c_conflicts_complete_holds", proposition: "H2c_conflicts_complete" },
      { kind: "helper", head: "private theorem", name: "structure_kept" },
      { kind: "theorem", name: "H2n_nonproductive_complete_holds", proposition: "H2n_nonproductive_complete" },
      { kind: "theorem", name: "H2l_leftRecursion_reported_holds", proposition: "H2l_leftRecursion_reported" },
      { kind: "helper", head: "private theorem", name: "leads_sound" },
      { kind: "helper", head: "private theorem", name: "hint_parts" },
      { kind: "helper", head: "private theorem", name: "not_nullable_sym" },
      { kind: "theorem", name: "H3_factorHint_sound_holds", proposition: "H3_factorHint_sound" },
      { kind: "helper", head: "private theorem", name: "lead_nullable" },
      { kind: "theorem", name: "H3k_hint_firstFirst_holds", proposition: "H3k_hint_firstFirst" },
      { kind: "helper", head: "private theorem", name: "lower_named" },
      { kind: "helper", head: "private theorem", name: "all_reachable" },
      { kind: "helper", head: "private def", name: "Before" },
      { kind: "helper", head: "private theorem", name: "follow_of_before" },
      { kind: "helper", head: "private theorem", name: "before_step" },
      { kind: "helper", head: "private theorem", name: "before_one" },
      { kind: "helper", head: "private theorem", name: "before_left" },
      { kind: "helper", head: "private theorem", name: "before_right" },
      { kind: "helper", head: "private theorem", name: "predicts_next" },
      { kind: "helper", head: "private theorem", name: "tree_unique" },
      { kind: "theorem", name: "U1_unambiguous_holds", proposition: "U1_unambiguous" },
      { kind: "helper", head: "private theorem", name: "checked_eq" },
      { kind: "helper", head: "private theorem", name: "prod_of_nullable" },
      { kind: "helper", head: "private theorem", name: "prod_of_first" },
      { kind: "helper", head: "private theorem", name: "shape_of_nullable" },
      { kind: "helper", head: "private theorem", name: "shape_of_first" },
      { kind: "helper", head: "private theorem", name: "term_of_prod" },
      { kind: "helper", head: "private def", name: "rank" },
      { kind: "helper", head: "private theorem", name: "rank_le" },
      { kind: "helper", head: "private theorem", name: "rank_pos" },
      { kind: "helper", head: "private theorem", name: "rank_lt" },
      { kind: "helper", head: "private theorem", name: "calls_head" },
      { kind: "helper", head: "private theorem", name: "calls_second" },
      { kind: "helper", head: "private theorem", name: "epsilon_rounds" },
      { kind: "helper", head: "private theorem", name: "repeatSteps_eq" },
      { kind: "helper", head: "private inductive", name: "Ready" },
      { kind: "helper", head: "private theorem", name: "Ready.adm" },
      { kind: "helper", head: "private theorem", name: "Ready.source" },
      { kind: "helper", head: "private theorem", name: "Ready.lowered" },
      { kind: "helper", head: "private theorem", name: "Ready.null" },
      { kind: "helper", head: "private theorem", name: "Ready.fst" },
      { kind: "helper", head: "private theorem", name: "Ready.eps" },
      { kind: "helper", head: "private theorem", name: "ready" },
      { kind: "helper", head: "private inductive", name: "Opens" },
      { kind: "helper", head: "private inductive", name: "Made" },
      { kind: "helper", head: "private theorem", name: "made_of_valid" },
      { kind: "helper", head: "private theorem", name: "build_one" },
      { kind: "helper", head: "private theorem", name: "build_two" },
      { kind: "helper", head: "private theorem", name: "expand_opens" },
      { kind: "helper", head: "private inductive", name: "Move" },
      { kind: "helper", head: "private theorem", name: "move_of_step" },
      { kind: "helper", head: "private inductive", name: "Finish" },
      { kind: "helper", head: "private theorem", name: "drop_cons" },
      { kind: "helper", head: "private theorem", name: "finish_back" },
      { kind: "helper", head: "private theorem", name: "step_ok" },
      { kind: "helper", head: "private theorem", name: "run_sound" },
      { kind: "theorem", name: "P2_parse_sound_holds", proposition: "P2_parse_sound" },
      { kind: "helper", head: "private def", name: "Good" },
      { kind: "helper", head: "private theorem", name: "good_move" },
      { kind: "helper", head: "private theorem", name: "eval_many" },
      { kind: "helper", head: "private theorem", name: "eval_valid" },
      { kind: "helper", head: "private theorem", name: "step_accept" },
      { kind: "helper", head: "private theorem", name: "step_good" },
      { kind: "helper", head: "private def", name: "need" },
      { kind: "helper", head: "private theorem", name: "need_close" },
      { kind: "helper", head: "private theorem", name: "need_cls" },
      { kind: "helper", head: "private theorem", name: "need_node" },
      { kind: "helper", head: "private def", name: "bound" },
      { kind: "helper", head: "private theorem", name: "need_le" },
      { kind: "helper", head: "private theorem", name: "need_none" },
      { kind: "helper", head: "private theorem", name: "bound_move" },
      { kind: "helper", head: "private theorem", name: "bound_init" },
      { kind: "helper", head: "private theorem", name: "good_init" },
      { kind: "helper", head: "private theorem", name: "run_good" },
      { kind: "theorem", name: "P1_parse_not_stuck_holds", proposition: "P1_parse_not_stuck" },
      { kind: "theorem", name: "P1f_fuel_holds", proposition: "P1f_fuel" },
      { kind: "helper", head: "private theorem", name: "prefix_good" },
      { kind: "theorem", name: "P1p_prefix_not_stuck_holds", proposition: "P1p_prefix_not_stuck" },
      { kind: "helper", head: "private def", name: "symsOf" },
      { kind: "helper", head: "private def", name: "Placed" },
      { kind: "helper", head: "private theorem", name: "placed_move" },
      { kind: "helper", head: "private theorem", name: "syms_finish" },
      { kind: "helper", head: "private theorem", name: "reads_nothing" },
      { kind: "helper", head: "private theorem", name: "scan_finish" },
      { kind: "helper", head: "private theorem", name: "prod_eq" },
      { kind: "helper", head: "private theorem", name: "seq_of_made" },
      { kind: "helper", head: "private theorem", name: "step_finish" },
      { kind: "helper", head: "private theorem", name: "run_finish" },
      { kind: "theorem", name: "P3_parse_complete_holds", proposition: "P3_parse_complete" },
    ],
  },
]

/** The path of a proof module under proofs/heald, such as `Heald/Theorems/Laws.lean`. */
export const proofPath = (entry: ProofModule): string => `${entry.module.replaceAll(".", "/")}.lean`

/** The theorems a table lists, in order, each with its module. */
export const listedTheorems = (table: ReadonlyArray<ProofModule>): ReadonlyArray<ListedTheorem & { readonly module: string }> =>
  table.flatMap((entry) =>
    entry.declarations.flatMap((declaration) => (declaration.kind === "theorem" ? [{ ...declaration, module: entry.module }] : [])),
  )

/** The helpers a table lists, in order, each with its module. */
export const listedHelpers = (table: ReadonlyArray<ProofModule>): ReadonlyArray<Helper & { readonly module: string }> =>
  table.flatMap((entry) =>
    entry.declarations.flatMap((declaration) => (declaration.kind === "helper" ? [{ ...declaration, module: entry.module }] : [])),
  )

/** The head a declaration of a proof module must start with, after at most a doc comment (ruling C3). */
export const headOf = (declaration: ProofDeclaration): string =>
  declaration.kind === "theorem" ? `theorem ${declaration.name} : ${declaration.proposition} :=` : `${declaration.head} ${declaration.name}`

/**
 * A plain dotted name (ruling R16): name parts of ASCII letters, digits,
 * `_`, `'`, `?`, `!` and the subscript digits U+2080 to U+2089, none
 * starting with a digit, a subscript, `'`, `?` or `!`, and none `_root_`.
 * So `helperTwice?`, `helper!`, `helper'` and `helper₁` pass. That is
 * narrower than Lean's identifiers on purpose: any other letter, such as
 * `α`, or a name in `«»`, is refused with the table's message, and a later
 * proof that needs one asks the owner.
 */
const plainName = /^[A-Za-z_][A-Za-z0-9_'?!₀-₉]*(?:\.[A-Za-z_][A-Za-z0-9_'?!₀-₉]*)*$/u

/** A proof module's name: `Heald.Theorems.` and one plain name part. */
const moduleName = /^Heald\.Theorems\.[A-Za-z_][A-Za-z0-9_']*$/u

/**
 * Whether the name `name` is equal to or under `protectedName`, name part
 * by name part: `seval.extra_eq_1` is under `seval`; `sevalExtra` is not.
 */
export const isAtOrUnder = (name: string, protectedName: string): boolean => {
  const parts = name.split(".")
  const prefix = protectedName.split(".")
  return prefix.length <= parts.length && prefix.every((part, index) => parts[index] === part)
}

/**
 * What the table's check reads besides the table: the approved
 * declarations of placement.json, each with its kind, by its name under
 * `Heald`; C2's modules, as `Heald.Spec` and the like; and the attribute's
 * name under `Heald`.
 */
export interface Protected {
  readonly approved: ReadonlyArray<{ readonly name: string; readonly kind: string }>
  readonly specModules: ReadonlyArray<string>
  readonly attribute: string
}

/**
 * Every finding about a table of proof modules (rulings C1 and C3), or
 * none:
 *
 * - each module is directly under `Heald.Theorems`, and no module repeats;
 * - each import is one of C2's modules or a proof module listed before it,
 *   and no import repeats;
 * - each name is a plain dotted name (`plainName`, ruling R16); no name
 *   repeats within its module;
 *   and no listed theorem's name repeats anywhere in the table. A helper's
 *   name may repeat in another module (ruling R13), since Lean makes each
 *   private name specific to its module, so two modules may each have a
 *   helper `aux`, even when one imports the other;
 * - each listed theorem proves a proposition: an approved declaration of
 *   kind `theorem`, which C3 makes a named proposition in Spec;
 * - no listed theorem's name, and no helper's, is equal to or under, name
 *   part by name part, an approved declaration or the attribute; and no
 *   helper's name is equal to or under a listed theorem's. So a
 *   hand-written `seval.extra_eq_1` fails here, whatever generated.txt
 *   lists.
 */
export const tableErrors = (table: ReadonlyArray<ProofModule>, given: Protected): ReadonlyArray<string> => {
  const modules = table.map((entry) => entry.module)
  const theorems = listedTheorems(table)
  const theoremNames = theorems.map((theorem) => theorem.name)
  const guarded = [...given.approved.map((entry) => entry.name), given.attribute]
  const moduleErrors = table.flatMap((entry, index) => [
    ...(moduleName.test(entry.module) ? [] : [`proofs table: ${entry.module} is not a module directly under Heald.Theorems`]),
    ...(modules.indexOf(entry.module) === index ? [] : [`proofs table: ${entry.module} is listed more than once`]),
    ...entry.imports.flatMap((name, at) => [
      ...(given.specModules.includes(name) || modules.slice(0, index).includes(name)
        ? []
        : [`proofs table: ${entry.module} imports ${name}, which is neither a module of C2 nor a proof module listed before it`]),
      ...(entry.imports.indexOf(name) === at ? [] : [`proofs table: ${entry.module} imports ${name} more than once`]),
    ]),
  ])
  const nameErrors = table.flatMap((entry) =>
    entry.declarations.flatMap((declaration) => {
      const where = `proofs table: ${entry.module}: ${declaration.kind === "theorem" ? "the theorem" : "the helper"} ${declaration.name}`
      const plain = plainName.test(declaration.name) && !declaration.name.split(".").includes("_root_")
      const inModule = entry.declarations.filter((other) => other.name === declaration.name).length
      const inTable = declaration.kind === "theorem" ? theoremNames.filter((name) => name === declaration.name).length : 0
      const repeated = inModule > 1 || inTable > 1
      const clashes = [
        ...guarded.filter((name) => isAtOrUnder(declaration.name, name)),
        ...(declaration.kind === "helper" ? theoremNames.filter((name) => isAtOrUnder(declaration.name, name)) : []),
      ]
      const proposition =
        declaration.kind === "theorem" && !given.approved.some((entry) => entry.name === declaration.proposition && entry.kind === "theorem")
          ? [`${where} proves ${declaration.proposition}, which is not an approved theorem's proposition`]
          : []
      return [
        ...(plain ? [] : [`${where} is not a plain dotted name`]),
        ...(repeated ? [`${where} is listed more than once`] : []),
        ...clashes.map((name) => `${where} is equal to or under the protected name ${name}`),
        ...proposition,
      ]
    }),
  )
  return [...moduleErrors, ...nameErrors]
}
