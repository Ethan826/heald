/** Bun's YAML decoder throws on invalid YAML and returns an untyped value. */
declare const Bun: {
  readonly YAML: { parse(source: string): unknown }
}
