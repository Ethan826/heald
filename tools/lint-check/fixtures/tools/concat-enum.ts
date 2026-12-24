enum Token {
  Prefix = "prefix",
}
export const join = (a: Token.Prefix, b: any): unknown => a + b
