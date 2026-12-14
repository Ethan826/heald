// Ambient names used by Bun entry points: the vendored
// decision-core-architecture renderer
// (.claude/skills/decision-core-architecture/diagram/onion.ts), whose
// `if (import.meta.main) process.stdout.write(...)` docs/diagrams/layers.ts
// pulls into the type check, and the closure generator
// (test/support/closure.ts) and the command comparator
// (test/support/commands.ts), which proofs/check.sh runs with `bun`.
// Declared here, one reviewed line each, instead of installing Bun's or
// Node's type packages.

/** Bun sets `main` on the entry module's `import.meta`. */
interface ImportMeta {
  /** Whether this module is the program's entry point. */
  readonly main: boolean
}

/** The part of Node's and Bun's `process` that the entry points use. */
declare const process: {
  /** Standard output. */
  readonly stdout: {
    /** Writes `text` to standard output. */
    write(text: string): boolean
  }
  /** Standard error. */
  readonly stderr: {
    /** Writes `text` to standard error. */
    write(text: string): boolean
  }
  /** The command line: the runtime, the script, then its arguments. */
  readonly argv: ReadonlyArray<string>
  /** The working directory. */
  cwd(): string
  /** The status the process exits with once its work is done. */
  exitCode: number | undefined
}
