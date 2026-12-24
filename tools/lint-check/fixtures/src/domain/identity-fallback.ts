import { Option } from "effect"

export const match = (value: Option.Option<string>): string =>
  Option.match(value, { onNone: () => "", onSome: (text) => text })

export const fallback = (value: Option.Option<string>): string =>
  Option.getOrElse(value, () => "")
