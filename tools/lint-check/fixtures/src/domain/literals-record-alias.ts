import { Record as Rec, Schema as S } from "effect"

const Suits = { Hearts: "hearts", Spades: "spades" } as const

export const Suit = S.Literals(Rec.values(Suits))
