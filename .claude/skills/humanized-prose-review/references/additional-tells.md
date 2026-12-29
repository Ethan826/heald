# Additional tells

These patterns come from an author's corrections of agent-written drafts.
Humanizer 4.0.0 does not list them. Check for them whichever Humanizer
catalog you use. Each one gives its nearest Humanizer pattern, so you can
tell an extension from a new pattern. A12 and A13 are different: they are
plain-language rules from published style guides, and neither marks AI writing.
The last section marks where published style guides recommend something
close to a Humanizer pattern, so an auditor does not flag the sourced
practice.

### A1. Figurative "carry" and "seam"

**Watch for:** *carry* in any form used figuratively ("the word carries the
number", "this example carries the section", "the types carry the
architecture", "the color carries information"); *seam* for a boundary
("the seam between the two layers", "decoded at the seam"); the stock
phrases "worth being precise about", "it's worth seeing why", "the part
worth being honest about", and *precisely* or *exactly this* used as an
intensifier ("So the guarantee is exactly this").
**Problem:** Each is a metaphor where a plain word would do, and models use
them far more often than people. One sighting is enough for an author who
has learned to spot them. Extends §12. The figurative verbs here belong to a
wider habit, an inanimate subject given an agent's verb; see R25 in the
researched tells.
Use the literal word: *has*, *holds*, *says*, *enforces*, *decides*, *is
what makes*; *boundary*, *interface*, *where A meets B*. Keep *carry* when
something is literally carried (a bridge, a load, a signal, a remainder in
arithmetic) and *seam* for the textile or geological sense.
**Before:**
> The word "endpoint" carries the number, so keep it. The decoder sits at the
> seam between the client and the service.
**After:**
> The word "endpoint" is what makes the number right, so keep it. The decoder
> sits at the boundary between the client and the service.

### A2. Label openers

**Watch for:** a noun phrase and a colon opening a sentence or paragraph
before an ordinary point: "One gap:", "One caveat:", "The catch:", "The
upshot:", "Short version:", "The fix:", "Net effect:".
**Problem:** It is a staged run-up (§4) compressed into a label. The reader
learns what kind of statement is coming before the statement itself. Make
the point, and let its content show that it is a caveat. Keep a label in a
form, a changelog, or a list whose format calls for one.
**Sources:** Microsoft's Writing Style Guide (verified) allows a bold term
and a period to open each item of a term list, and recommends bold run-in
labels such as Tip and Note; Google's code review guide (verified) asks
reviewers to label a comment's severity, such as Nit or FYI. Keep a label that
is itself information: a defined term, a warning type, a review severity. A2
and §19 apply only to a label that announces the kind of sentence to follow.
**Before:**
> One gap: the request can still fail before the schema runs.
**After:**
> The request can still fail before the schema runs.

### A3. Mirrored scope pair

**Watch for:** two short sentences of the same shape, the second negating
the first's scope: "It handles X. It does nothing about Y."; "The check
covers A. It does not cover B."; "The type tracks errors. It does not track
time."
**Problem:** A relative of the split contrast in §1. The symmetry sets the
rhythm, and the limit reads as a flourish rather than as information. State
the limit once, in whatever shape the sentence needs. Keep both halves when
the reader really needs both, but break the mirror.
**Before:**
> The schema handles malformed data. It does nothing about a network that's
> down.
**After:**
> The schema only covers bad data; a failed request still rejects the
> promise.

### A4. Tidy forward-pointing closer

**Watch for:** a closing sentence that promises the resolution will come
later, phrased as a neat summary ("Effect, below, puts both kinds of failure
in the same channel."; "We'll see how the next section closes that gap.");
a tie-a-bow return ("Which brings it back around to..."); a closing
parenthetical that restates the paragraph.
**Problem:** A relative of §2. The paragraph ends on a bow instead of a
fact, and a forward promise is a claim about a later passage that the
reader cannot yet check. Cut it. If the reader really needs to know where
something continues, give the location plainly ("Part 2 covers network
failures.").
**Before:**
> A failed request still rejects the promise. Effect, below, puts both kinds
> of failure in the same channel.
**After:**
> A failed request still rejects the promise.

### A5. Personified abstraction as the payoff

**Watch for:** an abstraction made the actor and given a clever verb,
usually at the end of the sentence where the point should land: "or wait
for one to escape", "the error slips through", "the bug hides in the
retry", "the type quietly lies".
**Problem:** The reader has to translate the image back into the event.
The wit is the agent's, and the author did not ask for it. Name the real
actor and use the literal verb. Personification the author wrote on purpose
(a function "telling lies", or one "working on this with its therapist") is
their voice; leave it. The tell is the agent adding it.
**Sources:** Point Made (chapters on zingers, figures of speech, and examples
and analogies; titles verified) recommends lively figures in argument, and
Orwell (verified) objects only to worn figures, while Google's developer
documentation style guide (verified) says to avoid figurative language. In
technical documentation use none; in an argument, a fresh figure the author
wrote stays. A1, A5 and §3 apply to stock figures and to figures the agent
adds.
**Before:**
> To learn which exceptions can occur, we read the code all the way down, or
> wait for one to escape.
**After:**
> To figure it out, we have to trace code all the way down, or observe what
> errors actually occur at runtime.

### A6. The negative tail

**Watch for:** a sentence that ends by naming what its subject is not, after a
comma: "is a mention, not a use", "Fix the cause, not the symptom", "test
instead of guessing".
**Problem:** The tail of §1 in its shortest form. The sentence is complete
before the comma, or the contrast could sit inside the main clause. An auditor
can read past it, because each half looks like information. Stop at the comma,
or fold the distinction in. Keep the tail only when the reader really holds
the belief it corrects, and then say so in a sentence of its own.
**Before:**
> A phrase discussed as an example of a tell is a mention, not a use.
**After:**
> A phrase discussed as an example of a tell does not count as one.

### A7. Praise before the work

**Watch for:** "Good catch", "Great point", "Nice call", "Fair point" opening a
reply, even when the rest of the sentence is ordinary.
**Problem:** A relative of §22. The compliment takes the place of the answer
and tells the reader nothing. Start with what happened or what you will do.
**Sources:** Google's engineering practices guide to code review comments
(verified) asks reviewers to praise good work and to say what makes it good.
Praise that says which thing was done well follows that guide. A7 applies
only to a stock compliment that opens a reply in place of the answer.
**Before:**
> Good catch, and it's easy to test.
**After:**
> It's easy to test.

### A8. Announcing what decides

**Watch for:** a sentence that points at the important part instead of giving
it: "that's the half that decides whether", "this is the part that matters",
"which is the bit that counts".
**Problem:** A relative of §3. Humanizer's §4 lists "the part" stand-ins
since commit 3e5f816; A8 also covers *the half*, *the bit*, and other
nouns in that slot. The writer tells the reader something is
significant, and the fact arrives later or never. State the fact, or the
condition it depends on.
**Before:**
> The auditor's read is still running, and that's the half that decides
> whether the loop would have caught it.
**After:**
> Whether the loop would have caught it depends on the auditor's read, which is
> still running.

### A9. Process jargon as a tail

**Watch for:** a phrase about method tacked on after a comma: ", test-first",
", end to end", ", in place", ", in one pass", ", by construction".
**Problem:** The sentence is over, and the tail claims rigor in shorthand the
reader may not share. Say what was done, in the order it was done, or cut it.
**Before:**
> I'm adding these with lint rules, test-first.
**After:**
> I'm adding these, and I'll write the lint tests before the rules.

### A10. The definition opener

**Watch for:** a sentence that opens by classifying a thing: "A finding is a
candidate for you to judge.", "A detector is optional and advisory."
**Problem:** A relative of §18. The writer defines a category where the reader
wants an instruction or a fact. Say what to do with the thing. *Weak alone.*
**Before:**
> A detector is optional and advisory. Run it once after the loop ends clean.
**After:**
> You can skip the detector. If you use one, run it once after the loop ends
> clean.

### A11. British spelling

**Watch for:** a British form of a word whose American spelling differs:
*-our* where American writes *-or*, *-re* for *-er*, *-ise* or *-yse*
for *-ize* or *-yze*, a doubled *l* before *-ed* or *-ing*, and a few
single words. The rule's `words` list in `scripts/tell_rules.json`
pairs each British form with its American one, and its probes are the
examples.
**Problem:** The owner writes American English, and a model drifts into
British forms in prose and in code alike. One British form
marks the text as not the writer's own. Use the American form; a quoted
British source keeps its spelling. *Strong.*

### A12. "Shall" for a requirement

**Evidence:** A plain-language rule; it does not mark AI writing. The Federal
Plain Language Guidelines (section III.a.1.iv, verified) say to use "must" for
an obligation and to avoid "shall", and Garner's Legal Writing in Plain
English (§35, table of contents verified) says to replace every "shall".
Nearest pattern: R19, a word in the wrong register.
**Watch for:** "shall" or "shall not" stating what a person or a program must
do in an instruction or a spec: "The client shall retry the request."
**Fix:** Write "must" for an obligation, "must not" for a prohibition, "may"
for permission and "should" for a recommendation. Leave a question ("Shall we
start?"), an offer ("Shall I open the issue?") and quoted legal text alone.
*Weak alone.*
**Lint:** `shall-requirement`. It skips "shall" at the start of a sentence, in
a question, after "I" or "we", inside quotation marks, and in capitals, where
a spec may use SHALL as RFC 2119 defines it.

### A13. Heavy connective at the start of a sentence

**Evidence:** A plain-language rule; it does not mark AI writing. Garner's 2017
ABA Journal column on how to start a sentence (verified) recommends opening
with a short connective such as "But", "So" or "Yet", and says heavy openers
such as "However" and "Furthermore" weigh prose down. Nearest patterns: §12
lists "Additionally" and R11 lists "moreover"; their lint rules already flag
those two words anywhere, so this rule leaves them out.
**Watch for:** a sentence that opens with "However,", "Furthermore",
"Consequently" or "Nevertheless".
**Fix:** Use "But", "So", "Still" or "Yet", or drop the connective when the
link is plain. The word in mid-sentence ("This, however, fails.") and
"however" meaning in whatever way ("However you configure it") are fine.
**Lint:** `heavy-connective-opener`, a note: it never blocks, since careful
writers open sentences this way too.

## Notes on Humanizer patterns

Published style guides recommend practices close to some Humanizer patterns.
Each note states where those sources draw the line; the pattern applies only
beyond it. Confidence follows the research notes: verified means the page
was read, and a chapter or section title alone is marked as such.

### On §2, closers

Point Made (chapters on ending with a bang, the pithy sentence and the
parting thought; titles verified) recommends a striking last line for a brief,
and Strunk (rule 9, verified) asks a paragraph to end in keeping with its
start. Gopen and Swan (verified) say the end of a unit should hold new
information. A short closing sentence that adds a fact follows those sources;
§2 applies to a closer that restates.

### On §6, lists of three

Strunk (rule 15, verified) asks for parallel form for ideas that really are
coordinate, while Garner (Legal Writing in Plain English §16, title verified)
and the Federal Plain Language Guidelines (III.a.3.ii, verified) condemn
doublets and triplets that repeat one idea. Three distinct, coordinate items
are sourced practice; §6 applies to an item that repeats another or was added
for rhythm.

### On §7, repeated openings

Gopen and Swan (verified) want the same character in the topic position from
sentence to sentence, while Garner's 2017 column (verified) and Google's tone
page (verified) ask writers to vary how sentences open. Keep the topic and
vary the way the sentence reaches it: a pronoun, a short phrase of context, a
short conjunction. §7 applies only to the same subject word repeated.

### On §8, dashes

No published style authority the research consulted supports a ban on
dashes. Microsoft's Writing Style Guide (verified) prescribes closed em dashes
and Point Made (chapter "A Dash of Style", title verified) recommends them.
Gopen and Swan (verified) offer the sourced alternative: a colon or semicolon
makes a second stress position, and a word such as "because" or "so" states
the relation that a dash leaves open.

### On §18, is and has

Garner (Legal Writing in Plain English §9, title verified) advises using fewer
forms of "to be", while §18 asks for "is" and "has" in place of "serves as".
Garner's target is a "to be" verb that hides an action ("is in violation of");
§18's is a showy substitute where the relation really is identity or
possession. If there is an action, use its verb; if there is none, use "is".

### On §19, bold labels

See A2: a label that is itself information stays.

### On §25, signposts

Garner (Legal Writing in Plain English §27, title verified) and Point Made
(chapter "Sneak Preview", title verified) recommend signposts and a preview,
and digital.gov (verified) asks long documents to tell readers what to expect;
Pinker (2014, verified) says signposts help the writer more than the reader.
A roadmap or summary belongs in a long document whose structure the reader
cannot see; §25 applies to a short text and to structure the reader can see.
