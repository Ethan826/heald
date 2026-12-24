import { Data } from "effect"

export class Empty extends Data.TaggedError("Empty")<{}> {}
