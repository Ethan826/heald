import { Schema } from "effect"
import { Channel } from "./channels.ts"

const suitNames = ["hearts", "spades"] as const

export const SuitFromTuple = Schema.Literals(suitNames)
export const Suit = Schema.Enum({ Hearts: "hearts", Spades: "spades" })
export const Card = Schema.Enum({ ...Suit.enums, Joker: "joker" })
export const Hearts = Schema.Literal(Suit.enums.Hearts)
export const EmailEnabled = Schema.Record(Channel, Schema.Boolean)
