// `push` on a type that is not an array is a pure operation: it returns a
// new stack and changes nothing. A class may assign its own fields.
interface StackOps<S, A> {
  readonly empty: S
  readonly push: (stack: S, item: A) => S
}

export class Pair {
  readonly first: number

  constructor(first: number) {
    this.first = first
  }
}

export const one = <S>(ops: StackOps<S, Pair>): S =>
  ops.push(ops.empty, new Pair(1))
