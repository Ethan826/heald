// A class may assign its own fields, but it may not mutate an array.
export class Collector {
  readonly items: Array<number> = []

  add(): ReadonlyArray<number> {
    this.items.push(1)
    return this.items
  }
}
