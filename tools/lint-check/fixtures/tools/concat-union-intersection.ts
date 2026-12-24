type Branded = string & { readonly brand: "Token" }
export const join = (a: Branded | number, b: any): unknown => a + b
