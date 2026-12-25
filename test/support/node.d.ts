// The project has no Node type package (as in tarlatan): each Node call a
// test uses is declared here, so a new one is a reviewed line rather than
// the whole of Node arriving with a dependency. These declare what the
// vendored-copy, artwork, layer and statement tests, the closure
// generator and the package witness of proofs/check.sh use: reading files
// as bytes or text, reading directories, checking that a path exists,
// reading a link without following it, an entry's type, size and
// modification time, SHA-256 of bytes or of UTF-8 text, and the fatal
// UTF-8 decoder of the digest stage's file reader.
declare module "node:fs" {
  /** Reads the whole file at `path` as bytes; throws when it cannot be read. */
  export function readFileSync(path: string): Uint8Array
  /** Reads the whole file at `path` as UTF-8 text; throws when it cannot be read. */
  export function readFileSync(path: string, encoding: "utf8"): string
  /** The names of the entries in the directory at `path`, without `.` and `..`. */
  export function readdirSync(path: string): ReadonlyArray<string>
  /** What `lstat` reports about one entry, without following a link. */
  export interface EntryStats {
    /** Whether the entry is a directory. */
    isDirectory(): boolean
    /** Whether the entry is a symbolic link. */
    isSymbolicLink(): boolean
    /** Whether the entry is a regular file. */
    isFile(): boolean
    /** The entry's size in bytes. */
    readonly size: number
    /** The entry's modification time, in milliseconds since the epoch, with any fraction the file system keeps. */
    readonly mtimeMs: number
  }
  /** What `lstat` reports about one entry when asked for exact integers. */
  export interface BigIntEntryStats {
    /** Whether the entry is a directory. */
    isDirectory(): boolean
    /** Whether the entry is a symbolic link. */
    isSymbolicLink(): boolean
    /** Whether the entry is a regular file. */
    isFile(): boolean
    /** The entry's size in bytes. */
    readonly size: bigint
    /** The entry's modification time, in whole nanoseconds since the epoch. */
    readonly mtimeNs: bigint
  }
  /** Describes the entry at `path` itself, never what a link points to. */
  export function lstatSync(path: string): EntryStats
  /** Describes the entry at `path` itself, with exact integer size and nanosecond time. */
  export function lstatSync(path: string, options: { readonly bigint: true }): BigIntEntryStats
  /** The text stored in the symbolic link at `path`; throws when `path` is not a link. */
  export function readlinkSync(path: string): string
  /** Whether anything exists at `path`; never throws. */
  export function existsSync(path: string): boolean
}

declare module "node:crypto" {
  /** A running digest; feed it with {@link Hash.update}, then read it once with {@link Hash.digest}. */
  export interface Hash {
    /** Adds `data` to the digest and returns the same digest. */
    update(data: Uint8Array): Hash
    /** Adds the UTF-8 bytes of `data` to the digest and returns the same digest. */
    update(data: string, encoding: "utf8"): Hash
    /** The digest of everything added, in lowercase hex. */
    digest(encoding: "hex"): string
  }
  /** Starts a digest with the named algorithm, such as `"sha256"`. */
  export function createHash(algorithm: "sha256"): Hash
}

declare module "node:util" {
  /** The WHATWG Encoding standard's UTF-8 decoder, here only in its fatal, BOM-keeping form: {@link TextDecoder.decode} throws on bytes that are not well-formed UTF-8 instead of writing U+FFFD. */
  export class TextDecoder {
    constructor(label: "utf-8", options: { readonly fatal: true; readonly ignoreBOM: true })
    /** The text `input` encodes; throws a TypeError when `input` is not well-formed UTF-8. */
    decode(input: Uint8Array): string
  }
}

declare module "node:process" {
  const process: {
    readonly version: string
    readonly versions: { readonly bun?: string }
  }
  export default process
}

declare module "node:worker_threads" {
  export const isMainThread: boolean
}
