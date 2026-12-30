import os
from pathlib import Path
import re
import sys


# Scan every tracked or unignored file except docs/, .claude/, Markdown,
# Lean and patches, plus the two vendored scripts named by the caller.
# Text matching can report file deletions or comments. It cannot see rm split
# as in r\m, r''m or 'r' + 'm', or written as character codes. It also cannot
# see a command held in a variable or a program that deletes by another name.
VENDORED = {
    ".claude/skills/agent-baseline/scripts/baseline.sh",
    ".claude/skills/proof-dossier/check-axioms.sh",
}
OTHER_DELETION = re.compile(
    r"\b(?:rmSync|rmtree|rmdir(?:Sync)?|rimraf)\b"
    r"|\bgit[ \t]+(?:-[^\n;&|]*?[ \t]+)?clean\b"
    r"|\bfind\b[^\n;&|]*\s-delete\b"
)
REMOVE = re.compile(r"\brm\b")
WRITTEN_ESCAPE = re.compile(r"\\[abefnrtv]")
COMMAND_END = re.compile(r"[;&|)\n]")
ARGUMENT_SPACE = re.compile(r"[ \t]+")
PLAIN_PATH = re.compile(r"[\w./][\w./-]*")
QUOTED_PATH = re.compile(
    r'"\$[A-Za-z_]\w*/(?:[\w./-]*[\w-]|\$[0-9]+)"(?:-\*\.[\w-]+)?'
)


def in_scope(path):
    return path in VENDORED or (
        not path.startswith(("docs/", ".claude/"))
        and Path(path).suffix.lower() not in {".md", ".markdown", ".lean", ".patch"}
    )


def file_operand(word):
    if PLAIN_PATH.fullmatch(word):
        return word.split("/")[-1] not in {"", ".", ".."}
    return QUOTED_PATH.fullmatch(word) is not None


def has_deletion(text):
    if OTHER_DELETION.search(text):
        return True
    for match in REMOVE.finditer(text):
        suffix = text[match.end():]
        if not suffix.startswith((" ", "\t")):
            return True
        operands = COMMAND_END.split(suffix, maxsplit=1)[0]
        arguments = ARGUMENT_SPACE.split(operands.strip(" \t"))
        if arguments[:1] == ["-f"]:
            arguments = arguments[1:]
        if not arguments or not all(map(file_operand, arguments)):
            return True
    return False


def may_delete_folder(text):
    if has_deletion(text):
        return True
    joined = text.replace("\\\n", "")
    if joined != text and has_deletion(joined):
        return True
    # An escape's letter can hide a word boundary. Treat the escape as a
    # line break so it also ends the preceding command's operands.
    separated = WRITTEN_ESCAPE.sub("\n", joined)
    return separated != joined and has_deletion(separated)


for raw in dict.fromkeys(sys.stdin.buffer.read().split(b"\0")):
    if not raw:
        continue
    name = os.fsdecode(raw)
    if in_scope(name):
        path = Path(name)
        text = os.readlink(path) if path.is_symlink() else path.read_text(
            encoding="utf-8", errors="replace"
        )
        if may_delete_folder(text):
            print(name)
