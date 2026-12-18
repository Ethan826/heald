import { Option } from "effect"

/** The three operations through which the parser reads stacks (design 7.6). */
export interface StackOps<S, A> {
  readonly empty: S
  readonly push: (stack: S, item: A) => S
  readonly uncons: (stack: S) => Option.Option<readonly [A, S]>
}

/** An immutable, opaque stack with shared tails (design 7.6). */
export class PersistentStack<A> {
  readonly #top: Option.Option<readonly [A, PersistentStack<A>]>

  private constructor(top: Option.Option<readonly [A, PersistentStack<A>]>) {
    this.#top = top
    Object.freeze(this)
  }

  /** Empty stack (design 7.6). */
  static empty<A>(): PersistentStack<A> {
    return new PersistentStack(Option.none())
  }

  /** Add an item in constant time, sharing the original stack (design 7.6). */
  static push<A>(stack: PersistentStack<A>, item: A): PersistentStack<A> {
    const pair = Object.freeze<readonly [A, PersistentStack<A>]>([item, stack])
    return new PersistentStack(Object.freeze(Option.some(pair)))
  }

  /** Read the stored top and tail in constant time, or none (design 7.6). */
  static uncons<A>(stack: PersistentStack<A>):
    Option.Option<readonly [A, PersistentStack<A>]> {
    return stack.#top
  }
}

/** Frozen operations for the persistent stack (design 5.2 and 7.6). */
export const persistentStack = <A>(): StackOps<PersistentStack<A>, A> =>
  Object.freeze({
    empty: PersistentStack.empty<A>(),
    push: (stack: PersistentStack<A>, item: A) =>
      PersistentStack.push(stack, item),
    uncons: (stack: PersistentStack<A>) => PersistentStack.uncons(stack),
  })

Object.freeze(PersistentStack.prototype)
Object.freeze(PersistentStack)
