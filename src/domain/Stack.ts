import { Option } from "effect"

/** The three operations through which the parser reads stacks. */
export interface StackOps<S, A> {
  readonly empty: S
  readonly push: (stack: S, item: A) => S
  readonly uncons: (stack: S) => Option.Option<readonly [A, S]>
}

/** An immutable, opaque stack with shared tails. */
export class PersistentStack<A> {
  readonly #top: Option.Option<readonly [A, PersistentStack<A>]>

  private constructor(top: Option.Option<readonly [A, PersistentStack<A>]>) {
    this.#top = top
    Object.freeze(this)
  }

  /** Empty stack. */
  static empty<A>(): PersistentStack<A> {
    return new PersistentStack(Option.none())
  }

  /** Add an item in constant time, sharing the original stack. */
  static push<A>(stack: PersistentStack<A>, item: A): PersistentStack<A> {
    const pair = Object.freeze<readonly [A, PersistentStack<A>]>([item, stack])
    return new PersistentStack(Object.freeze(Option.some(pair)))
  }

  /** Read the stored top and tail in constant time, or none. */
  static uncons<A>(stack: PersistentStack<A>):
    Option.Option<readonly [A, PersistentStack<A>]> {
    return stack.#top
  }
}

/** Frozen operations for the persistent stack. */
export const persistentStack = <A>(): StackOps<PersistentStack<A>, A> =>
  Object.freeze({
    empty: PersistentStack.empty<A>(),
    push: (stack: PersistentStack<A>, item: A) =>
      PersistentStack.push(stack, item),
    uncons: (stack: PersistentStack<A>) => PersistentStack.uncons(stack),
  })

Object.freeze(PersistentStack.prototype)
Object.freeze(PersistentStack)
