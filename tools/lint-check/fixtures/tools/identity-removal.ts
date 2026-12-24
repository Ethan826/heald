import { String } from "effect"

export const removeDots = (s: string): string => s.replaceAll(".", "")
export const removeX = (t: string): string => String.replace(t, /x/u, "")
