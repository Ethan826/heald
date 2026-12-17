// Canonical module of the Channel vocabulary: the one file that may spell
// its names.
import { Schema } from "effect"

export const Channel = Schema.Enum({ Email: "email", Sms: "sms" })
