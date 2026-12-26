import { Result, Schema } from "effect"

const partModes = Schema.Literals([
  "exhaustive:o3-a", "exhaustive:o3-b", "exhaustive:k10-o1",
])

/** The Vitest modes for the three exhaustive parts. */
export const exhaustiveParts = partModes.literals

/** An exhaustive part runs only its own workers. */
export type ExhaustivePart = typeof partModes.Type

/** The test commands understood by the suite reporter. */
export type Command = "fast" | "exhaustive" | "node" | ExhaustivePart

const modes = Schema.Union([Schema.Literals(["exhaustive", "node"]), partModes])

/** Interpret the Vitest mode, including Vitest's default mode of "test". */
export const commandForMode = (mode: string): Result.Result<Command, string> =>
  mode === "test" ? Result.succeed("fast") : Result.mapError(
    Schema.decodeUnknownResult(modes)(mode),
    () => `unknown Vitest mode: ${mode}`,
  )

const oracle = (name: string) => `test/oracle/${name}.test.ts`

/** The exhaustive workers selected for each part. */
export const partFiles = {
  "exhaustive:o3-a": ["o3-e0", "o3-e1", "o3-e2", "o3-e3"].map(oracle),
  "exhaustive:o3-b": ["o3-e4", "o3-e5", "o3-e6", "o3-e7"].map(oracle),
  "exhaustive:k10-o1": [
    "k10-e0", "k10-e1", "k10-e2", "k10-e3", "k10-e4", "k10-e5",
    "k10-e6", "k10-e7", "o1-a", "o1-b", "o1-c", "o1-d",
    "k6-e0", "k6-e1", "k6-e2", "k6-e3",
  ].map(oracle),
}
