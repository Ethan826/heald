import { Result } from "effect"
import { assert, expect, it } from "vitest"
import type { RKind } from "../oracle/description.ts"
import { readCase, readResult, writeCase, writeResult } from "./wire.ts"

// Each row changes one member of an ordered product or one variant payload.
// Literal JSON expectations also catch a reader and writer sharing a fault.
const caseLine = '{"id":"sample","kinds":["a","b"],"grammar":{"owner":0,'
  + '"rules":[["S",{"pure":null}]],"start":"S"}}'
const inRule = (expr: string) => caseLine.replace('{"pure":null}', expr)
const inPure = (value: string) => inRule('{"pure":' + value + '}')

type Edit = readonly [name: string, text: string, from: string, to: string]
const caseEdits: ReadonlyArray<Edit> = [
  ["case.id", caseLine, '"sample"', '"changed"'],
  ["case.kinds", caseLine, '["a","b"]', '["b","a"]'],
  ["case.grammar", caseLine, '{"owner":0,"rules":[["S",{"pure":null}]],"start":"S"}',
    '{"owner":0,"rules":[],"start":"S"}'],
  ["grammar.rules", caseLine, '[["S",{"pure":null}]]', '[]'],
  ["grammar.start", caseLine, '"start":"S"', '"start":"T"'],
  ["rule.name", caseLine, '["S",', '["T",'],
  ["rule.body", caseLine, '{"pure":null}', '{"alt":[]}'],
  ["term.class", inRule('{"term":["a"]}'), '"term":["a"]', '"term":["b"]'],
  ["pure.value", caseLine, '"pure":null', '"pure":1'],
  ["map.action", inRule('{"map":["id",{"pure":null}]}'), '"id",', '"fst",'],
  ["map.source", inRule('{"map":["id",{"pure":null}]}'), '"pure":null', '"pure":1'],
  ["tag action.name", inRule('{"map":[{"tag":"x"},{"pure":null}]}'), '"x"', '"y"'],
  ["const action.value", inRule('{"map":[{"const":1},{"pure":null}]}'), '"const":1', '"const":2'],
  ["seq.action", inRule('{"seq":["pair",{"pure":1},{"pure":2}]}'), '"pair"', '"right"'],
  ["seq.left", inRule('{"seq":["pair",{"pure":1},{"pure":2}]}'), '"pure":1', '"pure":0'],
  ["seq.right", inRule('{"seq":["pair",{"pure":1},{"pure":2}]}'), '"pure":2', '"pure":0'],
  ["alt.alternatives", inRule('{"alt":[]}'), '"alt":[]', '"alt":[{"pure":null}]'],
  ["star.action", inRule('{"star":["list",{"pure":null}]}'), '"list"', '"count"'],
  ["star.source", inRule('{"star":["list",{"pure":null}]}'), '"pure":null', '"pure":1'],
  ["label.name", inRule('{"label":["x",{"pure":null}]}'), '"x"', '"y"'],
  ["label.source", inRule('{"label":["x",{"pure":null}]}'), '"pure":null', '"pure":1'],
  ["ref.owner", inRule('{"ref":[0,"S"]}'), '"ref":[0', '"ref":[1'],
  ["ref.name", inRule('{"ref":[0,"S"]}'), '"ref":[0,"S"]', '"ref":[0,"T"]'],
  ["value.nat", inPure("1"), '"pure":1', '"pure":2'],
  ["value token.kind", inPure('{"tok":["a",1]}'), '"a",1', '"b",1'],
  ["value token.payload", inPure('{"tok":["a",1]}'), ',1]', ',2]'],
  ["pair.left", inPure("[1,2]"), '[1,2]', '[0,2]'],
  ["pair.right", inPure("[1,2]"), '[1,2]', '[1,0]'],
  ["tag value.name", inPure('{"tag":["x",1]}'), '"x"', '"y"'],
  ["tag value.value", inPure('{"tag":["x",1]}'), ',1]', ',2]'],
  ["list.values", inPure('{"list":[0,1]}'), '[0,1]', '[1,0]'],
]

const node = '{"id":["S",[]],"nullable":false,"productive":true,'
  + '"reachable":true,"first":["a"],"follow":[null],"items":[],"empty":null}'
const resultLine = '{"id":"sample","check":"ok","nodes":[' + node + '],"cycles":[]}'
const inItem = (item: string) => resultLine.replace('"items":[]', '"items":[' + item + ']')
const inTree = (tree: string) => resultLine.replace('"empty":null', '"empty":' + tree)
const inCheck = (refusal: string) => resultLine.replace('"check":"ok"',
  '"check":{"refused":[' + refusal + ']}')
const conflict = inCheck('{"conflict":{"node":["S",[]],"i":0,"j":1,'
  + '"kind":"firstFirst","shared":["a"],"hint":null}}')

const resultEdits: ReadonlyArray<Edit> = [
  ["result.id", resultLine, '"sample"', '"changed"'],
  ["result.check", resultLine, '"check":"ok"', '"check":{"refused":[]}'],
  ["result.nodes", resultLine, '[' + node + ']', '[]'],
  ["result.cycles", resultLine, '"cycles":[]', '"cycles":[[["S",[]]]]'],
  ["node.id", resultLine, '["S",[]]', '["T",[]]'],
  ["node.nullable", resultLine, '"nullable":false', '"nullable":true'],
  ["node.productive", resultLine, '"productive":true', '"productive":false'],
  ["node.reachable", resultLine, '"reachable":true', '"reachable":false'],
  ["node.first", resultLine, '"first":["a"]', '"first":["b"]'],
  ["node.follow", resultLine, '"follow":[null]', '"follow":[null,"b"]'],
  ["node.items", resultLine, '"items":[]', '"items":["end"]'],
  ["node.empty", resultLine, '"empty":null', '"empty":"unit"'],
  ["node id.rule", resultLine, '["S",[]]', '["T",[]]'],
  ["node id.path", resultLine, '["S",[]]', '["S",[1]]'],
  ["class item.kinds", inItem('{"cls":["a"]}'), '"cls":["a"]', '"cls":["b"]'],
  ["label item.text", inItem('{"label":["L",["S",[]]]}'), '"L"', '"X"'],
  ["label item.id", inItem('{"label":["L",["S",[]]]}'), '"L",["S",[]]', '"L",["S",[1]]'],
  ["one.child", inTree('{"one":"unit"}'), '"one":"unit"', '"one":{"many":[]}'],
  ["two.left", inTree('{"two":["unit","unit"]}'), '["unit","unit"]', '[{"many":[]},"unit"]'],
  ["two.right", inTree('{"two":["unit","unit"]}'), '["unit","unit"]', '["unit",{"many":[]}]'],
  ["pick.index", inTree('{"pick":[0,"unit"]}'), '[0,"unit"]', '[1,"unit"]'],
  ["pick.child", inTree('{"pick":[0,"unit"]}'), '[0,"unit"]', '[0,{"many":[]}]'],
  ["many.children", inTree('{"many":["unit"]}'), '"many":["unit"]', '"many":[]'],
  ["tree token.kind", inTree('{"tok":["a",1]}'), '"a",1', '"b",1'],
  ["tree token.payload", inTree('{"tok":["a",1]}'), ',1]', ',2]'],
  ["check.refused", inCheck('{"duplicateRule":"X"}'), '[{"duplicateRule":"X"}]', '[]'],
  ["duplicateRule.name", inCheck('{"duplicateRule":"X"}'), '"X"', '"Y"'],
  ["undefinedRule.name", inCheck('{"undefinedRule":["X",["S",[]]]}'), '"X"', '"Y"'],
  ["undefinedRule.site", inCheck('{"undefinedRule":["X",["S",[]]]}'),
    '"X",["S",[]]', '"X",["S",[1]]'],
  ["foreignReference.name", inCheck('{"foreignReference":["X",["S",[]]]}'), '"X"', '"Y"'],
  ["foreignReference.site", inCheck('{"foreignReference":["X",["S",[]]]}'),
    '"X",["S",[]]', '"X",["S",[1]]'],
  ["undefinedStart.name", inCheck('{"undefinedStart":"X"}'), '"X"', '"Y"'],
  ["unreachableRule.name", inCheck('{"unreachableRule":"X"}'), '"X"', '"Y"'],
  ["nonproductive.node", inCheck('{"nonproductive":["X",[]]}'), '"X"', '"Y"'],
  ["leftRecursion.cycle", inCheck('{"leftRecursion":[["X",[]],["Y",[]]]}'),
    '[["X",[]],["Y",[]]]', '[["Y",[]],["X",[]]]'],
  ["conflict.node", conflict, '"node":["S",[]]', '"node":["S",[1]]'],
  ["conflict.i", conflict, '"i":0', '"i":1'],
  ["conflict.j", conflict, '"j":1', '"j":2'],
  ["conflict.kind", conflict, '"firstFirst"', '"firstFollow"'],
  ["conflict.shared", conflict, '"shared":["a"]', '"shared":["b"]'],
  ["conflict.hint", conflict, '"hint":null', '"hint":{"cls":["a"]}'],
  ["class hint.kinds", conflict.replace('"hint":null', '"hint":{"cls":["a"]}'),
    '"cls":["a"]', '"cls":["b"]'],
  ["node hint.id", conflict.replace('"hint":null', '"hint":{"node":["A",[]]}'),
    '"A"', '"B"'],
]

const alphabet: ReadonlyArray<RKind> = ["a", "b"]
const fieldEdit = <A>(
  [name, text, from, to]: Edit,
  read: (line: string) => Result.Result<A, unknown>, write: (value: A) => string,
): void => {
  it(`changes the text when ${name} changes`, () => {
    const changed = text.replace(from, to)
    expect(changed).not.toBe(text)
    const before = read(text)
    const after = read(changed)
    assert(Result.isSuccess(before), JSON.stringify(before))
    assert(Result.isSuccess(after), JSON.stringify(after))
    expect(after.success).not.toEqual(before.success)
    expect(write(before.success)).toBe(text)
    expect(write(after.success)).toBe(changed)
  })
}

for (const edit of caseEdits) fieldEdit(edit, readCase, writeCase)
for (const edit of resultEdits) {
  fieldEdit(edit, (line) => readResult(alphabet, line),
    (result) => writeResult(alphabet, result))
}
