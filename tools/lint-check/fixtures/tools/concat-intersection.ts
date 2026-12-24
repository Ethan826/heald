type Branded = string & { readonly brand: "Token" }
export const join = (a: Branded, b: any): unknown => a + b
