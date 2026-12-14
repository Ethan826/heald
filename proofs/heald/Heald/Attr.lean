import Lean

namespace Heald

/-- `@[heald_exec]` marks an executable definition of the model: one entry
of the correspondence inventory of design 11.2, whose TypeScript
transcription the correspondence gate pairs with it. -/
initialize healdExecAttr : Lean.TagAttribute ←
  Lean.registerTagAttribute `heald_exec
    "an executable definition in heald's correspondence inventory (design 11.2)"

end Heald
