# Researched tells

These patterns come from a survey of published research and practitioner
writing in November 2026, and a second survey of sources published or
changed from November 1 to December 7, 2026, which added R23 to R27 and
updated R6, R9, R13, R16, R17 and R22. Humanizer 4.0.0 and the additional tells do not
list them, or list only part of them. Each entry gives its evidence, so you
can weigh it:

- Measured: a study with a stated corpus and method.
- Vendor: measured by a company that sells detection or humanizing,
  with little method published.
- Editors: Wikipedia editors' observation from cleanup work.
- Anecdote: forum or blog reports with no counts.

`**Lint:**` gives the `tell_lint.py` rule, or says none when only an auditor
can judge the tell. No single entry proves anything. Word habits change with
model releases, so distrust a vendor's word list sooner than a structural
pattern.

## Sentence structure

### R1. Participial clauses in general

**Evidence:** Measured. Instruction-tuned models use present participial
clauses at 2 to 5 times the human rate (Reinhart et al.).
**Watch for:** a clause after a comma that opens with an -ing verb, whatever
the verb: "The job finished early, leaving the queue empty." §15 is limited to
riders that claim significance.
**Fix:** Give the second event its own subject and verb, or cut it. Keep a
participle that says how or when something happened and reads naturally.
**Lint:** `participial-clause`. It skips a short -ing item inside a comma
list of three or more, such as "type, difficulty, reasoning pattern".

### R2. Nominalization chains

**Evidence:** Measured. Nominalizations run at 1.5 to 2 times the human rate
(Reinhart et al.), and The Economist found more Latinate suffixes than in
human text.
**Watch for:** nouns ending in -tion, -ment, -ance or -ence joined by *of*:
"the implementation of the validation".
**Fix:** Turn the main noun back into a verb with a named actor.
**Lint:** `nominal-chain`

### R3. A "that" clause as the subject

**Evidence:** Measured. Reinhart et al. give 173 to 331 percent of the human
rate, read here from a summary of the paper's appendix, so check its Table 3
before quoting this.
**Watch for:** "That the build failed suggests..."
**Fix:** Start with the fact: "The build failed, which suggests..."
**Lint:** none

### R4. Long sentences joined by "and"

**Evidence:** Measured. Models write long sentences with little variety in
length. They use fewer commas and semicolons than people, hardly any
parentheses, and "and" more than any other word (The Economist, 55,940
sentences, read through an excerpt). GPT-4o avoided clausal coordination in
Reinhart et al., so this varies by model.
**Watch for:** three or more *and*s in one sentence, and the sentence metrics
in the lint report.
**Fix:** Split the sentence where the logic turns, and use the punctuation
that says how the parts relate.
**Lint:** `and-chain`

### R25. Inanimate subjects with agent verbs

**Evidence:** Measured. Clark, Martin and Mahowald (October 2026) found that,
in essays, all nine frontier and near-frontier models they tested put
inanimate subjects with verbs that normally take a living one more often than
people do.
Editors: on Wikipedia's talk page (November 2026) editors call this
"agentification", see it mostly in Claude text, and name "hold", "carry" and
"remember" as the usual verbs. Extends A1 and A5.
**Watch for:** "A trigger holds only when its condition truly holds", "the
verb carries no negotiated contract row", "Most of the biography now rests on
the NDB entry", and this catalog's own example, "the cache remembers the last
value".
**Fix:** Make the person or program that acts the subject, or use *is*,
*has*, or *is in*.
**Lint:** none. A rule cannot tell this from a literal use such as "the cache
stores the value"; `figurative-carry` already catches *carry*.

### R26. Compressed syntax

**Evidence:** Measured. Clark et al. also found that most of the models use
more stacked nouns and longer dependencies than people, and more object
relative clauses with "that" dropped, in conversation. They tie this to
training that rewards dense text, and found Opus 5.5 lower than Opus 5 on 19
of their 21 comparisons. Editors on the same talk page describe crash
blossoms in Claude text.
**Watch for:** three or more nouns in a row ("reader-patience budget"),
headline syntax in running prose ("The skill registry catalogs project and
installed skills"), and a relative clause whose "that" is gone and whose verb
comes late.
**Fix:** Unpack the stack with a preposition or a verb, put "that" back, and
write a sentence the reader parses once.
**Lint:** none. Without a part-of-speech tagger a rule cannot tell a noun
stack from an ordinary compound.

## Word habits

### R6. Claude's stock phrases

**Evidence:** Anecdote from Hacker News threads, Claude forums and a Claude
Code issue, for the first list. Measured for the second list, by Graphite, a
marketing firm that compared 10,000 human articles with Opus 5.5 articles on
the same topics (October 2026): "this matters" at 116 times the human rate,
"is more than a ..., it" at 98, "why ... matters" at 92, "looking ahead the"
at 40, "rather than simply" at 32, "adds another layer" at 27, "dependable" at
23, and "in practice" at 7. Vendor for what dropped: Pangram (September 23,
2026) found that Opus 5.5 used "genuinely" 83 percent less than Opus 5 and
never wrote "the honest answer". Extends A1 and §12.
**Watch for:** load-bearing (figurative), worth stating plainly, carry the
argument, full stop (as a closer), "and the trap", the crux, first-class
citizen, honest take, the honest answer, sit with that, belt and suspenders,
smoking gun. Pangram's figures make "the honest answer" and "genuinely"
Opus 5 and older habits; keep checking for them, since older models stay in
use. Graphite's figures show Opus 5.5 overuses "this matters", "why X
matters", "is more than a X, it", "looking ahead the", "adds another layer",
"rather than simply" and "dependable".
**Fix:** Say what the thing does. Keep *load-bearing* for walls.
**Lint:** `claude-phrase`, `load-bearing`, `full-stop`, `claude-idiom`,
`rising-phrase`, and `dependable`, a weak rule that blocks only beside a
different tell in the same paragraph, since technical prose often uses the
word plainly. "In practice" is too common in human text for a rule.

### R7. Claude's word swaps

**Evidence:** Anecdote from one Hacker News thread, read through a summary.
Extends A1.
**Watch for:** *names* as a verb for *says* or *lists*; *verdict* for
*result*; *judge* for *validate*.
**Fix:** Use the plain word.
**Lint:** `name-verb`

### R8. "It changes no behavior"

**Evidence:** Anecdote from the same thread.
**Watch for:** a verb followed by *no* and a noun where English would use
*does not*: "the list contains no string".
**Fix:** "The list doesn't contain a string."
**Lint:** `verb-no`

### R9. Caveat shapes from 2026

**Evidence:** Editors. Wikipedia's page says these were extremely uncommon
before mid-2026, and in late 2026 added an example of "should be
distinguished from". Graphite (October 2026) found GPT-6 Astra writes "does
not establish" 275 times as often as Opus 5.5, so that phrase now points
mostly at GPT.
**Watch for:** "does not establish", "should not be confused with", "should
be distinguished from", and "rather than" used as a caveat.
**Fix:** State the limit directly, or cut a caveat nobody needs.
**Lint:** `caveat-shape`, `rather-than`

### R10. Stock frames

**Evidence:** Vendor. WriteHuman's list comes from 80,141 pairs that compare
AI input with its own humanized output. No human writing is in the comparison.
**Watch for:** plays a role, crucial role in, role in shaping, ensuring that,
while maintaining, aligns well with, is essential for, shaped by.
**Fix:** Say how one thing acts on the other.
**Lint:** `stock-frame`

### R11. Reminder and insight phrases

**Evidence:** Vendor. Pangram's n-gram ratios run into the thousands, with no
published sample.
**Watch for:** as a poignant, a powerful reminder, reminder of the enduring,
faced numerous challenges, newfound sense of purpose, even in the face of, in
today's fast-paced world, in the ever-evolving, important to note, paving the
way, shed light on, complex interplay, valuable insights; the words realm,
moreover, multifaceted, nuanced, camaraderie, palpable, profoundly.
**Fix:** Cut the phrase, then see whether the sentence still says anything.
**Lint:** `stock-phrase`, `shed-light`, `research-word`

### R12. Stock scenes and reviews

**Evidence:** Vendor (Pangram's phrase lists). Mostly fiction and reviews, so
rare in technical prose.
**Watch for:** took a slow sip, weight of unspoken, recently had the
pleasure, highly recommend, game-changer.
**Fix:** Write what happened.
**Lint:** `scene-stock`

### R13. Default names

**Evidence:** Vendor. In April 2025, with no method, Pangram said Emily or
Sarah made up 60 to 70 percent of names in AI articles; treat those two as
older-model defaults. Pangram's November 2026 model posts give newer ones:
GPT-6.1 Sol used "Mara" or "Maya" in 65 of 418 creative-writing responses,
favored the surname "Vale" and named men "Daniel"; Claude Haiku 5.5 favored
"Maya", "Ruth" and "Mara".
**Watch for:** any of these names in an invented example.
**Fix:** Use a less obvious name, or a real example.
**Lint:** `default-name` (Emily, Sarah, Mara, Maya). It also flags real
people and products, such as Maya Angelou or Autodesk's Maya, so it is weak
alone. Daniel and Ruth are too common in real text for a rule.

### R18. Stiff waffle

**Evidence:** Anecdote from editors at an ACES session, reported by Poynter.
**Watch for:** it can be argued that, broadly speaking, and an arch tone.
**Fix:** Make the claim, or say who argues it.
**Lint:** `waffle`

### R19. A near synonym in the wrong register

**Evidence:** Anecdote. Kory Stamper, reported by Poynter, says AI "fails at
contingency": *parsimonious* for lean staffing, *facile* for simple.
**Watch for:** a word that fits the dictionary but not the setting.
**Fix:** Use the word a person in that setting would use.
**Lint:** none

### R21. Synonym cycling

**Evidence:** Editors, citing Huang et al. Wikipedia lists this as dated.
**Watch for:** the same thing called three names in a row to avoid repeating
a word.
**Fix:** Repeat the word. A reader takes a new name for a new thing.
**Lint:** none

### R27. Trope lists from late 2026

**Evidence:** Anecdote. tropes.fyi labels each entry new, rising or
consistent (read December 2026, with no dates given), and FeedHive published
a list of 120 patterns under the MIT license in October 2026. Neither gives
counts. Extends §4 and A8.
**Watch for:** faux reveals: "here's the kicker" (tropes.fyi, consistent),
and "this is where it gets interesting", "what nobody tells you" and
"the part most people miss" (FeedHive). From the entries tropes.fyi marks
new: an opener that announces the answer
("Two constraints shape the design.");
"where the complexity actually lives"; a line written to be quoted
alone; a conclusion that keeps adding clauses; a sentence that reuses an
earlier phrase of its own as a payoff; headings that open with Where, What or
Why by default. tropes.fyi marks prose numbered as "The first... The
second..." rising. Each of the last five is *weak alone*. tropes.fyi calls
Wh-headings a serious tell on their own; this catalog does not, because
"What changed" and "Why" are ordinary headings in human docs and READMEs.
**Fix:** State the point. Give a heading the subject's name.
**Limits:** Point Made (chapters on numbering the path to victory and on
opening paragraphs with numbered reasons; titles verified) recommends counting
the reasons of an argument, Gopen and Swan's own revision opens with "First"
and "Second" (verified), and the Federal Plain Language Guidelines (III.b.4,
verified) number items when order or later reference matters. Announcing a
count is sourced practice when the items are separate and the reader will
refer back to them; the tell is a count announced for a short passage whose
items are visible at a glance.
**Lint:** `faux-reveal`, `actually-lives`. The rest needs a reader.

## Significance and sources

### R23. Shaping debate and forming part of the wider

**Evidence:** Editors. In November 2026 Wikipedia added a subsection
(WP:ITSHAPESDISCUSSIONS) on claims that a subject influenced discussions
about other topics, with examples from 2025 and 2026, and added
"forms part of the wider" to its list of significance phrases. Extends §13.
**Watch for:** "generated debate about",
"shaped emerging policy discussions about", "prompted broader reflection",
"raising philosophical questions about", "remained part of debates about",
"contributed to wider discussions about", often followed by three topics;
"forms part of the wider history".
**Fix:** Name who debated what, with a source, or cut the sentence.
**Lint:** `shaped-debate`, `wider-part`

### R24. Notability claims and primary sources

**Evidence:** Editors. Wikipedia says text from tools released between
mid-2025 and mid-2026 tries to prove a subject notable by naming its sources
and the kinds of source they are, and that text from 2026 on stresses how a
primary source identifies the subject. Extends §17.
**Watch for:** "independent coverage", "trade publications",
"local, regional or national media outlets",
"extensively documented across major national and regional media";
"His personal website identifies him as",
"His parliamentary biography records that",
"His institutional record also lists".
**Fix:** Give the fact and cite the source, and say what the outlet reported.
**Lint:** `notability-claim`, `source-identifies`

## What is missing

### R5. Absent specifics

**Evidence:** Measured for quotation (The Economist: models "do not quote
experts"); vendor for the rest (Pangram).
**Watch for:** no quoted person, few proper nouns, no first-hand experience,
no local knowledge, no criticism of any view, relentless positivity.
**Fix:** Ask the author for the detail. Never invent one to fill the gap.
Wikipedia's editors, citing Geng and Trotta and Reinhart et al., list forms
people use more: *there
is a*, *wrote*, *died*, *very*, *perhaps*, *tends to*, *in order to*, *the
fact that*. Do not count these as tells.
**Limits:** Strunk (rule 13, verified) and digital.gov (verified) say to cut
"the fact that", "very" and similar words that do no work. Cutting them is
good editing; their presence is still no evidence of machine writing.
**Lint:** none

### R20. Saying a subject is minor, then praising it

**Evidence:** Editors.
**Watch for:** a preamble granting that the subject is small, followed by a
claim of its importance anyway.
**Fix:** Keep the facts and drop both moves.
**Lint:** none

## Format and residue

### R14. Decorative Unicode

**Evidence:** Vendor. Pangram lists box drawing, the approximately sign, the
warning sign and arrows; check marks and keycap digits lead its emoji list.
**Watch for:** those characters in prose. Arrows are in §20.
**Fix:** Use words: *about 5 minutes*, *Warning:*, *done*.
**Lint:** `decor-unicode`

### R15. Markdown in plain text

**Evidence:** Vendor and Editors. Pangram reports bold at 43 times and headers
at 23 times the human rate. Wikipedia calls stray triple backticks among the
least ambiguous signs.
**Watch for:** literal asterisks, hashes, backticks or `[text](url)` in a
commit message, email or other plain-text target.
**Fix:** Remove the syntax. Run the lint with `--plain` for such targets.
**Lint:** `markdown-leak`

### R16. The template essay

**Evidence:** Vendor (Pangram's guide to AI writing patterns). Pangram's
September 2026 comparison of Opus 5.5 with Opus 5 found "in short" up from 9
uses to 100, summary markers up about tenfold per 1,000 words, and bullet
items up 85 percent.
**Watch for:** paragraphs of near-equal length, a long conclusion opening
*Overall*, *In summary* or *In short*, a first sentence that repeats the
request, bullets where two sentences would do.
**Fix:** End on the last new fact. Let paragraphs run as long as their point.
**Limits:** Point Made (chapter on recasting the main points in a separate
conclusion; title verified) recommends a conclusion for a brief, and
digital.gov (verified) asks a long document to summarize itself at the top.
A summary or separate conclusion belongs in a long brief or document; in
commits, replies, PR descriptions and short docs, end on the last new fact.
**Lint:** `conclusion-opener`

### R17. The edit-summary formula

**Evidence:** Editors, about Wikipedia edit summaries; it applies directly to
commit messages and PR descriptions. The page's edit-summary section, expanded
through 2026, says the more assurances one summary stacks, the stronger the
sign, and that people who cite policy in a summary write brief statements. An
editor on the talk page (December 3, 2026) adds that human summaries tend to
be shorter than AI ones. Anecdote for the commit-specific
items: ai-slop-linter (MIT) adapts commit rules from another MIT-licensed
style package, and drops the phrases and rules that matched human commit
messages in its own samples.
**Watch for:** stacked assurances ("for clarity and compliance", "improved
clarity, flow, and readability"), "preserving the original meaning" and other
notes on what was kept or avoided, service tone ("carefully reviewed",
"apologize for any inconvenience"), an itemized inventory of the work ("added
inline citations, internal links", parameter names), stress on sourcing
("added sourced content"), and "addressed reviewer feedback". In commits,
also: hedging about the change itself, a long explanation of a small change,
marketing words, a trailing clause that justifies the change in general
terms, and a performance claim with no number.
**Fix:** Say what changed and why. Give the number behind a performance
claim, or drop the claim.
**Lint:** `commit-formula`, `assurance-stack`

### R22. Citation and template residue

**Evidence:** Editors. An invalid ISBN checksum is a very likely sign. A
`utm_source=chatgpt.com` link shows only that a chatbot found the source.
**Watch for:** invalid ISBNs; DOIs that fail to resolve or lead elsewhere;
`utm_source=openai`, `utm_source=chatgpt.com`, `utm_source=copilot.com`,
`referrer=grok.com`; placeholders such as `2026-xx-xx`,
`INSERT_SOURCE_URL_HERE`, `[Describe the section here]`; and a chat
interface's writing-block markup left in the text, such as
`:::writing{variant="document" id="68427"}`. Wikipedia's markup page has
seen the "document" form since June 2026 and a "standard" form since
mid-November, and lists a `chat_message` form with a title.
**Fix:** Check every citation against its source, and remove what fails. The
lint checks ISBNs and strings only, so an auditor must resolve DOIs.
**Lint:** `url-residue`, `placeholder`, `isbn-checksum`, `writing-markup`

## Reading the evidence

- Em dashes no longer point at one lab. In July 2026 The Economist found only
  Claude still above the human rate, and Pangram found Gemini 3 Pro below it.
  Since then Wikipedia has moved em dashes to its historical signs (2022 to
  September 2026), Graphite found Opus 5.5 uses them 99 percent less than
  Opus 5, and Pangram counted two em dashes in all of Claude Haiku 5.5's
  benchmark answers but found them in 29.7 percent of GPT-6.1 Sol's. §8 still
  applies as a style rule; a dash count alone says little about the source.
- Each lab has habits of its own. Desai, Iyyer and colleagues (November 2026)
  asked frontier models to name the lab behind a text and recorded the cues
  they cited when they named it correctly. The authors counted how often the
  models cited each cue, and kept a cue cited on at least 25 percent of a
  lab's texts and 1.5 times more often than for any other lab. They did not
  measure whether the texts show the feature, so these are the models' stated
  reasons. For GPT: curly quotes, no serial comma in news
  writing, one-line paragraphs in stories. For Claude: clauses strung on a
  repeated "and" or with no conjunction, "the way..." phrasing, spaced dashes,
  and stories that end quietly and return to their opening. For Gemini:
  mixed curly and straight quotes, scare quotes, stacked adjectives, and
  italics for emphasis. Pangram measured one of these: GPT-6.1 Sol used curly
  apostrophes in 73.9 percent of its answers.
- Wikipedia's word list for GPT-6 (from mid-2026) cites a review that editors
  tagged as a possibly unreliable source in December 2026, and the page says
  it has no examples of these words yet. Do not add a word to the lint on that
  list alone. The lint's "quietly" (§12) and "multifaceted" (R11) come from
  other sources, and the `dependable` rule and "this matters" in
  `rising-phrase` rest on Graphite's counts; "steady" is not linted.
- ai-slop-linter adds a note when a text has more than three hyphenated
  compounds per hundred words. Treat that note as a prompt to check §10; this
  skill has no rule for it.
- Sources disagree. Pangram says AI avoids semicolons, while explainx,
which sells training, lists semicolon antithesis as a Claude habit. WriteHuman found semicolon rates and
  sentence length barely changed by humanizing. Treat rhythm metrics as
  prompts for an auditor.

## Sources

- Reinhart et al., [Do LLMs write like humans?](https://arxiv.org/html/2410.16107v1)
- Shaib et al., [Measuring AI "Slop" in Text](https://arxiv.org/html/2509.19163)
- The Economist, ["How to spot AI writing"](https://www.economist.com/culture/2026/07/30/how-to-spot-ai-writing), read through [an excerpt](https://daringfireball.net/linked/2026/08/11/economist-ai-writing)
- Pangram, [9 Signs of AI Writing](https://www.pangram.com/signs-of-ai-writing), [spotting patterns](https://www.pangram.com/blog/comprehensive-guide-to-spotting-ai-writing-patterns), [overused phrases](https://www.pangram.com/blog/walking-through-ai-phrases)
- [Wikipedia: Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing), its [markup page](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing/Markup) and its [talk page](https://en.wikipedia.org/wiki/Wikipedia_talk:Signs_of_AI_writing) (threads "Overuse of active voice", November 26 to 27, 2026, and "WANTED: Examples of Claude output", November 28, 2026, the source of the NDB example)
- Clark, Martin and Mahowald, [Why is AI-generated language so hard to understand?](https://arxiv.org/abs/2610.29162)
- Desai et al., [Frontier models need only one text to unmask its human or AI author](https://arxiv.org/abs/2611.26216)
- Graphite, [AI Tells](https://graphite.io/five-percent/research/ai-tells) and [the Opus 5.5 update](https://graphite.io/research/ai-tells-opus-5-5-update), by a marketing firm
- Pangram, [Can Pangram detect Opus 5.5?](https://www.pangram.com/blog/can-pangram-detect-opus-5-5), [GPT-6.1 Sol](https://www.pangram.com/blog/can-pangram-detect-gpt-6-1-sol) and [Claude Haiku 5.5](https://www.pangram.com/blog/can-pangram-detect-claude-haiku-5-5)
- [tropes.fyi](https://tropes.fyi), [FeedHive ai-slop-detector](https://github.com/FeedHive/ai-slop-detector) (MIT) and [ai-slop-linter](https://www.npmjs.com/package/ai-slop-linter) (MIT), all anecdotal and read for ideas only
- [WriteHuman](https://writehuman.ai/blog/ai-tells-in-2026), which sells a humanizer
- [Poynter](https://www.poynter.org/reporting-editing/2026/ai-changing-human-writing-editors-em-dash/)
- [explainx](https://explainx.ai/blog/claude-opus-5-load-bearing-claudisms-writing-tells-2026) and [a Hacker News summary](https://zeli.app/en/story/49461817), both anecdotal
