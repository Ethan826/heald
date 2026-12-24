export const token = (row: { readonly EVENT_CD?: string }): string => row.EVENT_CD ?? ""
