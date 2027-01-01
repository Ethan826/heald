// The project installs no type package it has not reviewed (task T02d,
// ruling C2), and @types/commonmark 0.27.10 was written for an older
// version. So the part of commonmark 0.31.2 that the cross-check in
// test/support/crosscheck.ts uses is declared here, one reviewed member at
// a time: the parser, the node walker and six node fields. `Node` is a
// class because the module exports its constructor, which the contract
// test uses as a witness, independent of any walk, that a value is a node
// the parser built.
// test/docs/crosscheck.test.ts checks each declaration against the
// installed package (ruling C3). No member whose name starts with `_` is
// declared: those are the package's private fields.
//
// The cross-check's module is crosscheck.ts and not commonmark.ts on
// purpose: beside a commonmark.ts, TypeScript would take this file as that
// module's declaration and drop the ambient module below.
declare module "commonmark" {
  /** A 1-based line and column of the source. */
  type Position = readonly [number, number]

  /** One node of a parsed document, block or inline; the module exports its constructor. */
  class Node {
    /** A node of the given type; the parser passes source positions for a block node and none for an inline node. */
    constructor(nodeType: string, sourcepos?: readonly [Position, Position])
    /** The node's type, such as `paragraph` or `code_block`. */
    readonly type: string
    /** The node that contains this one; null only for the document. */
    readonly parent: Node | null
    /** The node's literal text, such as a code block's content; null where it has none. */
    readonly literal: string | null
    /** A link or image destination, or null for other nodes. */
    readonly destination: string | null
    /** A fenced code block's info string, empty when the fence has none; null for every other node, an indented code block included. */
    readonly info: string | null
    /** A block node's first and last source positions; undefined for an inline node, which the parser builds without one. */
    readonly sourcepos: readonly [Position, Position] | undefined
    /** A walker over this node and its descendants, in document order. */
    walker(): NodeWalker
  }

  /** One step of a walk: a node, entered or left. */
  interface NodeWalkerEvent {
    /** Whether the walk is entering the node, rather than leaving it. */
    readonly entering: boolean
    /** The node entered or left. */
    readonly node: Node
  }

  /** A depth-first walk over a node and its descendants. */
  interface NodeWalker {
    /** The next event of the walk, or null once the walk is over, on this and every later call. */
    next(): NodeWalkerEvent | null
  }

  /** The CommonMark 0.31.2 block and inline parser; it must be called with `new`. */
  class Parser {
    /** A parser with the default options. */
    constructor()
    /** Parses Markdown text into a document node. */
    parse(input: string): Node
  }
}
