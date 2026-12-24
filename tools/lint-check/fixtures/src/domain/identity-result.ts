import { Result } from "effect"

export const noToken = Result.succeed("")
export const noText = (): string => ""
