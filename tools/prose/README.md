# Prose gate

`bun run prose` runs `tell_lint.py` over the repository's Markdown and
fails on any blocking finding. `bun run check` includes it. `check.sh`
lists what it skips and why.

`tell_lint.py` and `tell_rules.json` are copied unchanged from
github.com/Ethan826/skills, path `skills/humanized-prose-review/scripts/`,
at the commit named in `VENDORED.json`. Updates come from that
repository. Do not edit the copies here.

Before checking real files, `check.sh` requires
`tools/prose-fixtures/must-fail.md` to fail and
`tools/prose-fixtures/clean.md` to pass.

A reviewed exception for one file goes in
`keep/<path with / replaced by _>.json`, with a reason on every entry, in
the format the humanized-prose-review skill describes. Adding one needs
the owner's approval.
