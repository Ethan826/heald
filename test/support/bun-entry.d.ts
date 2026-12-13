// Ambient names used by the vendored decision-core-architecture renderer
// (.claude/skills/decision-core-architecture/diagram/onion.ts) in its Bun
// entry point, `if (import.meta.main) process.stdout.write(...)`, which
// docs/diagrams/layers.ts pulls into the type check. Declared here, one
// reviewed line each, instead of installing Bun's or Node's type packages.

/** Bun sets `main` on the entry module's `import.meta`. */
interface ImportMeta {
  /** Whether this module is the program's entry point. */
  readonly main: boolean
}

/** The part of Node's and Bun's `process` the renderer writes to. */
declare const process: {
  /** Standard output. */
  readonly stdout: {
    /** Writes `text` to standard output. */
    write(text: string): boolean
  }
}
