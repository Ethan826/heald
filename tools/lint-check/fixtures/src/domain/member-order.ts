// The order helper of the skill's "Closed vocabularies" example.
import { Array, Option, Order, Record as Rec } from "effect"
import { Priority } from "./priorities.ts"

/** Orders the members of a vocabulary as its definition lists them. */
export const memberOrder = <Members extends Readonly<Record<string, string>>>(
  vocabulary: { readonly enums: Members },
): Order.Order<Members[keyof Members]> => {
  const members: ReadonlyArray<string> = Rec.values(vocabulary.enums)
  const positionOf = (value: string) =>
    Option.getOrElse(
      Array.findFirstIndex(members, (member) => member === value),
      () => Array.length(members),
    )
  return Order.mapInput(Order.Number, positionOf)
}

export const PriorityOrder = memberOrder(Priority)
export const isMoreUrgent = Order.isGreaterThan(PriorityOrder)
