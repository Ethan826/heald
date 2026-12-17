// Canonical module of the Priority vocabulary.
import { Schema } from "effect"

export const Priority = Schema.Enum({
  Low: "low",
  Normal: "normal",
  Urgent: "urgent",
})
