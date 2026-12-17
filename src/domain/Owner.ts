/** The identity of a single rule set, as specified in design 5.2. */
export class Owner {
  readonly #brand: boolean = true

  private constructor() {
    Object.freeze(this)
  }

  /** Allocate a fresh identity for a rule set (design 5.2). */
  static make(): Owner {
    return new Owner()
  }

  /** Test whether two owners denote the same rule set (design 5.2). */
  readonly same = (other: Owner): boolean => this.#brand && this === other
}

Object.freeze(Owner.prototype)
Object.freeze(Owner)
