// Pins for vendored code (skill dependency-intake, "Vendoring").
//
// Four directories hold copies from github.com/Ethan826/skills, each with a
// VENDORED.json that names its source, tag and commit, the SHA-256 of every
// copied file, and the project's own files kept beside them ("own"):
//
// - .claude/skills: house skills. Claude Code launched by tarlatan reads
//   only project and local settings, so the skills reach a supervised agent
//   only as copies in the repository.
// - tools/lint-check: the effect-v4 lint check's fixtures and runner.
// - tools/prose: the prose linter.
// - tools/tsdoc: the TSDoc gate, its cases and its pinned TypeScript.
//
// Fact: every file in each directory, except the manifest, the files the
// manifest names as the project's own, and node_modules, is listed with its
// digest, and every listed file exists with that digest. Every manifest
// names the same commit. Counterexamples it must fail: an edited copy, a
// file added beside them, a listed file removed. Blind spot: it cannot tell
// whether a manifest matches its source commit; refreshing a copy rewrites
// the manifest from `git archive` of the commit it names.
//
// Codex reads `.agents/skills`, not `.claude/skills`, so `.agents/skills`
// must be the relative link `../.claude/skills`, checked below.
import { describe, expect, it } from "@effect/vitest"
import { Array as Arr, Order as Ord, Record as Rec, String as Str } from "effect"
import { createHash } from "node:crypto"
import { lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs"
import skillsManifest from "../../.claude/skills/VENDORED.json"
import lintManifest from "../../tools/lint-check/VENDORED.json"
import proseManifest from "../../tools/prose/VENDORED.json"
import tsdocManifest from "../../tools/tsdoc/VENDORED.json"

// vitest runs from the repository root; no @types/node is installed.
declare const process: { cwd: () => string }

/** The repository root. */
const root = process.cwd()

/** The manifest's file name inside each vendored directory. */
const manifestName = "VENDORED.json"

/** The SHA-256 of a file's bytes, in hex. */
const digestOf = (path: string): string => createHash("sha256").update(readFileSync(path)).digest("hex")

/** Whether the entry at `path` is a directory (a link is not followed). */
const isDirectory = (path: string): boolean => lstatSync(path).isDirectory()

/** Joins a directory-relative prefix and a name. */
const joined = (prefix: string, name: string): string => (Str.isEmpty(prefix) ? name : `${prefix}/${name}`)

/** Every file under `relative` of `base`, as paths relative to `base`. */
const filesUnder = (base: string, relative: string): ReadonlyArray<string> =>
  Arr.flatMap(readdirSync(`${base}/${relative}`), (name) => {
    const path = joined(relative, name)
    return isDirectory(`${base}/${path}`) ? filesUnder(base, path) : [path]
  })

/** The installed packages a vendored directory may hold beside its copies. */
const installDirectory = "node_modules"

/** Every file under `base` except the manifest, the project's own files and installed packages. */
const presentFiles = (base: string, own: ReadonlyArray<string>): ReadonlyArray<string> =>
  Arr.filter(
    filesUnder(base, ""),
    (path) => path !== manifestName && !Arr.contains(own, path) && !Str.startsWith(`${installDirectory}/`)(path),
  )

/** One vendored directory and its manifest's file table. */
interface Vendored {
  readonly name: string
  readonly base: string
  readonly commit: string
  readonly own: ReadonlyArray<string>
  readonly files: Readonly<Record<string, string>>
}

/** The vendored directories this test pins. */
const vendored: ReadonlyArray<Vendored> = [
  { name: "skills", base: `${root}/.claude/skills`, commit: skillsManifest.commit, own: [], files: skillsManifest.files },
  { name: "lint-check", base: `${root}/tools/lint-check`, ...lintManifest },
  { name: "prose", base: `${root}/tools/prose`, ...proseManifest },
  { name: "tsdoc", base: `${root}/tools/tsdoc`, ...tsdocManifest },
]

describe("vendored manifests", () => {
  it("name their sources and full commit ids", () => {
    expect(skillsManifest.source).toBe("https://github.com/Ethan826/skills")
    expect(skillsManifest.commit).toMatch(/^[0-9a-f]{40}$/)
  })

  it.each(vendored)("$name names the skills commit", ({ commit }) => {
    expect(commit).toBe(skillsManifest.commit)
  })

  it.each(vendored)("$name lists exactly the files present, and never an empty list", ({ base, own, files }) => {
    const listed = Arr.sort(Rec.keys(files), Ord.String)
    expect(Arr.isReadonlyArrayNonEmpty(listed)).toBe(true)
    expect(Arr.sort(presentFiles(base, own), Ord.String)).toEqual(listed)
  })

  it.each(vendored)("$name holds every listed file to its recorded digest", ({ base, files }) => {
    expect(Rec.map(files, (_digest, path) => digestOf(`${base}/${path}`))).toEqual(files)
  })
})

describe("the .agents/skills link", () => {
  it("is the relative symbolic link ../.claude/skills", () => {
    const link = `${root}/.agents/skills`
    expect(lstatSync(link).isSymbolicLink()).toBe(true)
    expect(readlinkSync(link)).toBe("../.claude/skills")
  })
})
