# JSON's grammar (RFC 8259)

Read by the coordinator on 2026-12-13 from
https://www.rfc-editor.org/rfc/rfc8259.txt: T. Bray (ed.), "The
JavaScript Object Notation (JSON) Data Interchange Format", RFC 8259,
STD 90, IETF, December 2017. The grammar below is quoted from sections 2
to 7. `DIGIT` and `HEXDIG` are ABNF core rules from RFC 5234, appendix
B.1 (`DIGIT = %x30-39`; `HEXDIG = DIGIT / "A" / "B" / "C" / "D" / "E" /
"F"`, and ABNF quoted strings are case-insensitive, so `a` to `f` match
too); RFC 5234 was not reread on that day.

heald's second grammar is JSON (owner, 2026-12-13), with `JSON.parse` as
an oracle for well-formed text.

## The grammar, quoted

```abnf
      JSON-text = ws value ws

      begin-array     = ws %x5B ws  ; [ left square bracket
      begin-object    = ws %x7B ws  ; { left curly bracket
      end-array       = ws %x5D ws  ; ] right square bracket
      end-object      = ws %x7D ws  ; } right curly bracket
      name-separator  = ws %x3A ws  ; : colon
      value-separator = ws %x2C ws  ; , comma

      ws = *(
              %x20 /              ; Space
              %x09 /              ; Horizontal tab
              %x0A /              ; Line feed or New line
              %x0D )              ; Carriage return

      value = false / null / true / object / array / number / string
      false = %x66.61.6c.73.65   ; false
      null  = %x6e.75.6c.6c      ; null
      true  = %x74.72.75.65      ; true

      object = begin-object [ member *( value-separator member ) ]
               end-object
      member = string name-separator value

      array = begin-array [ value *( value-separator value ) ] end-array

      number = [ minus ] int [ frac ] [ exp ]
      decimal-point = %x2E       ; .
      digit1-9 = %x31-39         ; 1-9
      e = %x65 / %x45            ; e E
      exp = e [ minus / plus ] 1*DIGIT
      frac = decimal-point 1*DIGIT
      int = zero / ( digit1-9 *DIGIT )
      minus = %x2D               ; -
      plus = %x2B                ; +
      zero = %x30                ; 0

      string = quotation-mark *char quotation-mark
      char = unescaped /
          escape (
              %x22 /          ; "    quotation mark  U+0022
              %x5C /          ; \    reverse solidus U+005C
              %x2F /          ; /    solidus         U+002F
              %x62 /          ; b    backspace       U+0008
              %x66 /          ; f    form feed       U+000C
              %x6E /          ; n    line feed       U+000A
              %x72 /          ; r    carriage return U+000D
              %x74 /          ; t    tab             U+0009
              %x75 4HEXDIG )  ; uXXXX                U+XXXX
      escape = %x5C              ; \
      quotation-mark = %x22      ; "
      unescaped = %x20-21 / %x23-5B / %x5D-10FFFF
```

## Notes for heald

- `JSON-text = ws value ws`, and each
  structural character has `ws` on both sides, so between two
  tokens there are two adjacent `ws` repetitions. Whitespace can be
  split between them in more than one way, so the grammar is ambiguous,
  and heald's LL(1) check reports a conflict there: after a token, a
  space could start either repetition. The design restates the grammar so
  that whitespace attaches to one side of each token (for example,
  after every token, plus once at the start), and shows the restated
  grammar accepts exactly the same strings.
- Section 8.2 says the ABNF
  allows a string such as `"\uDEAD"`, an escaped unpaired surrogate,
  and that implementations then behave unpredictably. That is
  six characters of well-formed text, so heald's refusal of malformed
  input (an unpaired surrogate in the JavaScript string itself) does not
  apply to it.
- The coordinator observed on 2026-12-13 that
  Bun's `JSON.parse` accepts a quoted string holding a raw unpaired
  surrogate, which heald refuses. Differential agreement with
  `JSON.parse` therefore holds only on well-formed UTF-16 input, and
  heald's refusal is tested on its own.
- Section 8.1 says parsers MAY ignore a leading
  U+FEFF. heald's JSON grammar does not, unless the design says
  otherwise and gives its reason.
- Section 9 lets a parser set limits on the size of a text,
  its depth of nesting, the range of its numbers and the contents of
  its strings. heald's grammar recognizes the
  syntax; the values it builds are the design's choice.
