import type { Natural } from "./Natural.ts"

/** A derivation tree, as in Lean Tree and design 5.6. */
export type Tree<T> =
  | { readonly _tag: "Tok"; readonly token: T }
  | { readonly _tag: "Unit" }
  | { readonly _tag: "One"; readonly child: Tree<T> }
  | { readonly _tag: "Two"; readonly left: Tree<T>; readonly right: Tree<T> }
  | { readonly _tag: "Pick"; readonly index: Natural; readonly child: Tree<T> }
  | { readonly _tag: "Many"; readonly children: ReadonlyArray<Tree<T>> }

/** A matched token (Lean Tree.tok). */
export const tok = <T>(token: T): Tree<T> =>
  Object.freeze({ _tag: "Tok", token })

/** An empty derivation (Lean Tree.unit). */
export const unit = (): Tree<never> => Object.freeze({ _tag: "Unit" })

/** A unary derivation (Lean Tree.one). */
export const one = <T>(child: Tree<T>): Tree<T> =>
  Object.freeze({ _tag: "One", child })

/** A sequence derivation (Lean Tree.two). */
export const two = <T>(left: Tree<T>, right: Tree<T>): Tree<T> =>
  Object.freeze({ _tag: "Two", left, right })

/** The chosen alternative (Lean Tree.pick). */
export const pick = <T>(index: Natural, child: Tree<T>): Tree<T> =>
  Object.freeze({ _tag: "Pick", index, child })

/** Repeated derivations (Lean Tree.many). */
export const many = <T>(
  children: ReadonlyArray<Tree<T>>,
): Extract<Tree<T>, { readonly _tag: "Many" }> =>
  Object.freeze({ _tag: "Many", children: Object.freeze([...children]) })
