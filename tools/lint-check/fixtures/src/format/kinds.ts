// Canonical module of a vocabulary that only this Format decoder knows: wire
// tags live beside the decoder that owns them, not in Domain.
import { Schema } from "effect"

export const Kind = Schema.Enum({ Result: "result", Failure: "failure" })
