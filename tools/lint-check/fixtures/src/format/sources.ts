// Canonical module of Source. It may spell its own names, but not those of
// another vocabulary.
import { Schema } from "effect"

export const Source = Schema.Enum({ File: "file", Pipe: "pipe" })
export const fallback = "sms"
