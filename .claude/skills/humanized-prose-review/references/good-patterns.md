# Good patterns

When you remove a tell in an audit, you have to put a sentence in its
place. This
page lists the habits of clear technical and argumentative writing to
use there. The habits are grouped by level: words, sentences,
paragraphs, the shape of a document, argument, and evidence.
After those come the six genres that this skill reviews: the commit
message, the pull request description, the README, the code review
comment, the reply in a thread, and the plan or design doc. The last
section lists habits that no published source states. The index at the
end lists, by ID, each tell except §10, §21 and R13 (§1 to §26 in the
[Humanizer catalog](humanizer-4.0.0.md), A1 to A11 in the [additional
tells](additional-tells.md), R1 to R27 in the [researched
tells](researched-tells.md)) with the habits that replace it.

Each habit has a numbered heading that states it as an instruction.
Under the heading come:

- a Source line that lists the published works stating the habit, or,
  in the last section only, the mark "Unsourced";
- what the habit does for the reader;
- examples marked Better and, for most habits, Weaker, written for this
  page; the Weaker ones show tells, so never copy them;
- the tells the habit replaces;
- its limits: where it stops applying, and where it comes close to a
  tell.

The Source line ends each citation with how well it was checked.
"Verified" means the agent that built this page read the cited text, and that text states the habit. "Title verified" means the agent read only the
book's table of contents, and the title of the cited section states the
principle. Every citation of Garner's *Legal Writing in Plain English*
and Guberman's *Point Made* is title verified. "Known" means the source
is widely reported to say this but the agent did not read its text;
when a known citation comes from a particular summary, it says "as
summarized in" and gives the summary's title.
Every source is paraphrased. Full citations are listed under
Sources, before the index.

## Words

### 1. Choose the short, everyday word

Source: Orwell, "Politics and the English Language", rules 2 and 5
(verified); Federal Plain Language Guidelines, section III.a.3
(verified); Google developer documentation style guide, "Tone"
(verified).

A reader understands a familiar word at once. A long or borrowed word
makes the reader stop and translate it, and a word chosen to sound
weighty adds nothing to the meaning.

Weaker:

> The caching layer leverages a robust eviction methodology to
> facilitate optimal utilization of available memory.

Better:

> When memory is full, the cache drops the entry that has gone longest
> without a read.

Replaces: §12, §16, R7, R11, R14, R19.

Limits: A technical term the reader shares is the everyday word for that
reader; "eviction" is fine in a note to engineers who run caches. R19 is
a different mistake: a rare word whose dictionary meaning is right but
which is wrong for the context. Write a decorative symbol (R14) as
words, such as "about 5 minutes" for "~5 minutes", except in math.

### 2. Prefer the specific word to the general one

Source: Strunk, *The Elements of Style*, rules 12 and 16 (verified).

A general word such as "issues" or "connected to" leaves the reader to
guess which thing you mean. A specific word lets the reader check the
claim.

Weaker:

> The outage was connected to some issues with the configuration.

Better:

> The outage began when a configuration change set the database
> connection limit to 10, and the eleventh request waited until it
> timed out.

Replaces: §14, R5, R12.

Limits: If you do not know how two things relate, keep the vague word
and ask the writer; §14 forbids inventing the relation. Likewise, keep
a modifier next to what it modifies: put "only" next to the word it
limits.

### 3. Describe the mechanism in literal words

Source: Orwell, "Politics and the English Language", rule 1 and the
passage on dying metaphors (verified); Google developer documentation
style guide, "Tone", which lists figurative language among things to
avoid where possible, and "Write inclusive documentation", which says
not to use metaphors (verified).

A stock figure makes the reader translate the image back into the
event. The literal sentence says what happens, so the reader can check
it.

Weaker:

> The retry logic is a safety net that catches errors before they slip
> through to the user.

Better:

> When a request to the payment service fails, the client sends the
> request again up to three times before showing the user an error.

Replaces: §3, A1, A5, R6, R25.

Limits: Orwell objects to worn figures, so a fresh one passes his test.
Google's guide says not to use metaphors in documentation, and this
skill follows a published guide over its own catalogs, so in
documentation use none.
Outside documentation, a figure the author wrote on purpose stays (A5).
A comparison that explains a mechanism is an analogy; see habit 32.

### 4. Cut the words the reader would not miss

Source: Strunk, rule 13 (verified); Orwell, rule 3 (verified); Federal
Plain Language Guidelines, section III.a.3.ii, on doublets (verified);
Garner, *Legal Writing in Plain English*, sections 5 and 16 (title
verified); Zinsser, *On Writing Well*, chapter "Clutter", as summarized
in LitCharts (known).

The reader spends time on each extra word, and the words that matter
stand out less among them.

Weaker:

> It is important to note that in certain cases the script could
> potentially fail if and when the disk becomes full.

Better:

> The script can fail when the disk is full.

Replaces: §9, R10, R11, R18.

Limits: Keep every fact and every qualification the meaning needs. You
may cut "very", "in order to" and "the fact that" when you edit, but
R5 records that people use them more often than models do. Their
presence is no sign of machine writing, so never count them as tells.

### 5. Call one thing by one name

Source: Federal Plain Language Guidelines, section III.a.3.iv
(verified); Fowler, "elegant variation", in *The King's English* and
*Modern English Usage*, as summarized in Wikipedia's article "Elegant
variation" (known).

A new word suggests a new thing. If the job, the task and the run are
one thing, call it the job every time.

Weaker:

> The importer reads each file. When the ingestion tool finds a bad
> row, the loader stops and reports it.

Better:

> The importer reads each file. When it finds a bad row, the importer
> stops and reports the row number.

Replaces: R21.

Limits: Fowler allowed a change of word where repeating one would be
ambiguous or very monotonous. In technical prose, vary only pronouns
and pointing words such as "it" or "this file". Never vary the name of
a component. Strunk's rule 17 makes a related point about tense: a
summary keeps one tense (verified).

### 6. Use the verb for the action, and "is" or "has" when nothing happens

Source: Federal Plain Language Guidelines, sections III.a.1.iii and
III.a.2.i, on hidden verbs (verified); Garner, *Legal Writing in Plain
English*, sections 9 and 15 (title verified); Gopen and Swan, "The
Science of Scientific Writing", structural principle 5 (verified).

"Performs validation of" turns the verb "validates" into a noun, and
the reader has to turn it back. "Serves as" is a longer way to write
"is".

Weaker:

> The gateway performs validation of the token and serves as the entry
> point for every request.

Better:

> The gateway validates the token and is the entry point for every
> request.

Replaces: §18, R2.

Limits: In section 9, Garner recommends strong verbs and few forms of
"be", especially in the passive; §18 warns against a showy verb where
the relation is identity or possession. If something happens, use the
verb for it; if nothing happens, use "is" or "has".

### 7. Write "must" for a requirement

Source: Federal Plain Language Guidelines, section III.a.1.iv
(verified); Garner, *Legal Writing in Plain English*, section 35, on
replacing "shall" (title verified).

"Shall" and "it is expected that" leave the reader unsure whether the rule binds, and "must" makes clear
that it does.

Weaker:

> The client shall retry failed uploads, and it is expected that the
> retry count be configurable.

Better:

> The client must retry a failed upload. The operator must be able to
> set the number of retries.

Replaces: R19.

Limits: Write "must not" for a prohibition, "may" for permission and
"should" for a recommendation. In a specification that defines its own requirement keywords at the
top, use those keywords.

### 8. Write to the reader as "you", in words you could say aloud

Source: Federal Plain Language Guidelines, sections II.b, III.a.2.ii
and III.a.1.v (verified); Google developer documentation style guide,
"Second person" (verified); Microsoft Writing Style Guide, "Write like
you speak" (verified); Garner, *Legal Writing in Plain English*, section
20 (title verified); Pinker, "Why Academics Stink at Writing", on "we"
for a writer and reader looking at something together (verified).

An instruction to "you" says who acts. A sentence you could say aloud
is one the reader can parse on the first pass.

Weaker:

> No configuration file is needed. Users are advised that results will
> be preserved automatically.

Better:

> You don't need a configuration file. The tool saves your results
> when it exits.

Replaces: §11, A10, R18.

Limits: Google's guide says not to use "we" in instructions, while
Pinker uses "we" for a writer and reader looking at something together.
Use "you" in instructions, and "we" in an argument or for your own team.
Google also notes that speech is wordier than writing, so write a
sentence as you would say it, then cut the extra words speech adds.

### 9. Leave out sales talk, forced politeness and cheering

Source: Google developer documentation style guide, "Tone" (verified);
Microsoft Writing Style Guide, which lists "let's" among the
contractions it uses (verified).

Words such as "simply", "easy" and "seamless", and an exclamation
point, tell the reader how to feel about the instruction. They do not add information, and a reader who finds the step hard feels talked down to.

Weaker:

> Simply run the installer and you're all set! Enjoy a seamless
> setup experience.

Better:

> Run the installer. It takes about two minutes and does not ask any questions.

Replaces: §4, §16, §22, A7.

Limits: Microsoft's guide uses "let's", and Google's avoids it; follow
the house guide, and remember that §4 flags "let's" only as an opener
before a routine point. "Please" in a message to a colleague is
courtesy; leave it out of instructions in documentation.

### 10. Use American spelling

Source: Google developer documentation style guide, "Highlights",
https://developers.google.com/style/highlights (verified).

One British form in American text reads as a lapse, and it marks the
text as not the author's own.

Better:

> The serializer normalizes each record before it writes the record to
> disk.

Replaces: A11.

Limits: A quotation from a British source keeps its spelling. In this
skill's own files, paraphrase such a source, because the repository's
spelling gate flags a British form even inside a quotation.

## Sentences

### 11. Make the actor the subject and put the action in a verb

Source: Gopen and Swan, structural principles 3 and 5 (verified);
Strunk, rule 10 (verified); Orwell, rule 4 (verified); Pinker, "Why
Academics Stink at Writing", on nominalizations (verified); Garner,
*Legal Writing in Plain English*, section 17, and Guberman, *Point
Made*, chapter 9, on calling parties by name (title verified); Williams
and Bizup, *Style*, lessons "Actions" and "Characters" (known).

Readers look for who did what in the subject and the verb. A noun such
as "compilation", or a passive verb with no actor, hides one or both.

Weaker:

> Compilation of each branch occurs on push. Failures are reported.

Better:

> The build server compiles each branch when someone pushes to that branch, and
> it emails the author when a build fails.

Replaces: §11, A5, R2, R3, R25.

Limits: Use the passive when the actor is unknown or does not matter,
or when the thing acted on is the topic of the paragraph: "The file is
deleted after seven days." Gopen and Swan point out that a passive can
put old information first (habit 14), and they warn against using the
active voice by rote. Call a team or a person by name, such as "the
billing team", in place of an abstraction such as "stakeholders".

### 12. Keep the subject, the verb and the object close together

Source: Gopen and Swan, structural principle 1 and the section on
subject-verb separation (verified); Federal Plain Language Guidelines,
sections III.b.2 and III.b.5 (verified); Garner, *Legal Writing in
Plain English*, section 7 (title verified); Strunk, rule 16 (verified).

Readers hold the subject in mind until the verb arrives, and they treat
whatever comes between as an interruption.

Weaker:

> The cache, which the team added last year after the database ran out
> of connections during the spring sale and which now holds about 2 GB,
> expires every hour.

Better:

> The cache expires every hour. The team added it last year, after the
> database ran out of connections during the spring sale. It now holds
> about 2 GB.

Replaces: R3, R26.

Limits: A short phrase between subject and verb does no harm: "The
cache, at 2 GB, expires every hour."

### 13. Put a short condition before the instruction, and the rule before its exceptions

Source: Google developer documentation style guide, "Sentence
structure" and "Procedures" (verified); Federal Plain Language
Guidelines, sections III.b.4 and III.b.5 (verified).

A reader who meets the condition first can skip an instruction that
does not apply. A reader who meets the rule first can fit each
exception to it.

Weaker:

> A dry run is advisory. Pass `--apply` once you have read its output
> if the changes should be written.

Better:

> To write the changes, read the dry run's output, then run the command
> again with `--apply`.

Replaces: A10.

Limits: The Federal guidelines put a long condition with several parts
after the main clause, or in a list or a table (habit 27); Google's
advice is about short goals in instructions. Either way, the reader
never has to keep a long condition in mind before learning what to do.

### 14. Begin with what the reader already has, and end with what is new

Source: Gopen and Swan, structural principles 2, 4 and 6 (verified);
Williams and Bizup, *Style*, lessons "Cohesion and Coherence" and
"Emphasis" (known).

A sentence that opens on something the reader has already met links to
the sentence before it. The new material then arrives where the reader
expects it.

Weaker:

> The import finished at 04:10, leaving the queue empty. A second
> import of the same file was started by the scheduler at 04:15 by
> mistake.

Better:

> The import finished at 04:10 and emptied the queue. Five minutes
> later the scheduler started the same import again by mistake.

Replaces: R1, A9.

Limits: Gopen and Swan call this a principle and say it is not a rule.
A participle that says how or when something happened can stay (R1).

### 15. Put the point you want weighed at the end of the sentence

Source: Gopen and Swan, the section on the stress position (verified);
Strunk, rule 18 (verified); Garner, *Legal Writing in Plain English*,
section 11 (title verified); Guberman, *Point Made*, chapters 11 and 49,
on ending a brief (title verified); Microsoft Writing Style Guide, "Top
10 tips for Microsoft style and voice", and Google developer
documentation style guide, "Dashes", which both allow dashes
(verified).

Readers give the most weight to what comes just before a period, and a
colon or semicolon creates a second place of stress inside a sentence.
If the sentence ends on a restatement or a tag, nothing new is in
that place.

Weaker:

> Most of the build time goes to installing dependencies, which is
> something we should look at. That is the real cost.

Better:

> Of the build's twelve minutes, nine go to installing dependencies; a
> dependency cache would cut that to about one minute.

Replaces: §2, §8, §15, A6.

Limits: Guberman recommends ending a brief on a final thought or a pithy
line (chapters 11 and 49). Such a line passes when it states a new fact;
a line that restates the paragraph is §2. A colon or semicolon is the
sourced way to replace most dashes. No published source backs the ban on
dashes in §8, which is this skill's own choice: Microsoft's and Google's
style guides allow dashes.

### 16. Say what a thing is, and save "not" for denial and real contrast

Source: Strunk, rule 11 (verified); Federal Plain Language Guidelines,
section III.b.3 (verified); Garner, *Legal Writing in Plain English*,
section 10 (title verified); digital.gov plain language guide, "Style"
(verified).

To read a negative, the reader builds the idea and then throws it away.
A positive statement gives the reader only the idea to keep.

Weaker:

> The check does not run unless the branch is not a draft. It covers
> merges. It does not cover rebases.

Better:

> The check runs only when a branch that is ready for review is
> merged.

Replaces: §1, A3, A6, R8, R9.

Limits: Strunk keeps "not" for denial and contrast. That matches the
keep rule in §1: a contrast stays when it corrects a belief the reader
holds (habit 47) or when both halves give information. The non-goals
of a design doc are negatives on purpose (habit 46).

### 17. Fit each sentence's length to what it says

Source: Garner, *Legal Writing in Plain English*, section 6 (title
verified); Gopen and Swan, on long sentences (verified); Strunk, rule 14
(verified); Federal Plain Language Guidelines, section III.b.1
(verified); Guberman, *Point Made*, chapters 37 and 38 (title verified).

A short sentence suits a single fact the reader must remember. A long
one suits a series of attempts or a chain of causes, if each new item
arrives at a clear stopping point.

Weaker:

> The import job failed and we raised the memory limit and split the
> job in two and moved it to a larger machine and it still failed.

Better:

> The import job failed because row 48,112 has a date in the year
> 20024. Before we found that row, we raised the memory limit, split
> the job in two and moved it to a larger machine; each time the job
> ran for about an hour and stopped with the same error.

Replaces: R4, R16.

Limits: In section 6, Garner recommends an average near 20 words. Gopen
and Swan defend long sentences that give information in the order
readers expect. The passage they revise was hard to read because its
sentences put information where readers did not expect it, and shorter
sentences would not have fixed that. This skill's lint,
scripts/tell_lint.py, reports sentence length as a metric only. A row of
short fragments is a separate tell, §2.

## Paragraphs and flow

### 18. Give each paragraph one topic, and state it in the first sentence

Source: Strunk, rules 8 and 9 (verified); Federal Plain Language
Guidelines, sections III.c.1, III.c.3 and III.c.4 (verified); Garner,
*Legal Writing in Plain English*, sections 24 and 26 (title verified);
Guberman, *Point Made*, chapter 15 (title verified).

A reader who skims reads first sentences. If each first sentence says
what its paragraph is about, that reader can find the paragraph they
need without reading the others.

Weaker:

> We tested three queue libraries. The team also wants to move the
> service to a new region next quarter. The second library dropped
> messages under load, and the third needs a broker we do not run.

Better:

> Of the three queue libraries we tested, only the first fits. The
> second dropped messages under load, and the third needs a broker we
> do not run.

Replaces: §6, §24, R16.

Limits: The Federal guidelines suggest about 150 words or fewer and
varied lengths, and they allow an occasional paragraph of one sentence.
Such a paragraph is fine when it adds a fact; §2 flags one that
restates. Strunk says a paragraph should end in keeping with its
opening topic.

### 19. Say how each sentence follows from the one before

Source: Gopen and Swan, the section on logical gaps (verified); Federal
Plain Language Guidelines, section III.c.2, which credits Garner with
three kinds of transition (verified); Garner, "How to Start a Sentence"
(verified); Garner, *Legal Writing in Plain English*, section 25 (title
verified); Guberman, *Point Made*, chapter 45 and the interlude on
"because" (title verified); Google developer documentation style guide,
"Tone" (verified).

Words such as "so", "because" and "but" tell the reader whether the
next clause is a cause, a result or an exception. Without them the
reader has to guess, and a dash makes the reader guess as well.

Weaker:

> The train is due at 14:10. The last ferry leaves at 14:30. The walk
> from the station takes ten minutes. Additionally, trains are often
> late.

Better:

> The train is due at 14:10, the last ferry leaves at 14:30, and the
> walk from the station to the pier takes ten minutes, so if your train
> is more than ten minutes late, you will miss the ferry.

Replaces: §8, §12, R4, R11.

Limits: Use a connective only where the relation exists. Google's tone
page notes that some connecting words make writing stiff. Garner
prefers the short ones, such as "but", "so" and "yet", to "however",
"furthermore" and "accordingly", and a sentence may begin with "But" or
"So".

### 20. Keep one topic across sentences, and vary how each sentence opens

Source: Gopen and Swan, on the topic position (verified); Garner, "How
to Start a Sentence" (verified); Google developer documentation style
guide, "Tone" (verified).

When the same thing is the topic of several sentences, the reader
follows one story. When every sentence also opens with the same word,
the passage sounds mechanical.

Weaker:

> The scheduler reads the queue every minute. The scheduler skips
> paused jobs. The scheduler writes a log line for each job it starts.

Better:

> The scheduler reads the queue every minute. It skips paused jobs, and
> for each job it starts, it writes a line to the log.

Replaces: §7.

Limits: Do not ban the repeated word (§7 says so too). Vary the opening
with a pronoun, a phrase of context, or a short connective. Garner
reports that fewer than half the sentences in edited prose begin with
their subject.

### 21. Explain what this reader lacks, and nothing the reader supplied

Source: Pinker, "Why Academics Stink at Writing", and the APS Observer
report of his 2015 lecture, on the curse of knowledge (verified);
Federal Plain Language Guidelines, sections III.a.2.iii and III.a.3.iii
(verified); Garner, *Legal Writing in Plain English*, section 18 (title
verified); digital.gov plain language guide, "Write for the reader"
(verified).

Writers leave out the steps that seem obvious to them, and they forget
which abbreviations the reader knows. Both leave a reader who cannot
follow the text.

Weaker:

> Ran the canary w/ new GC flags; p99 regressed so rolled back per
> runbook.

Better:

> I deployed the new garbage collection settings to one server first.
> The slowest 1 percent of requests took twice as long there, so I put
> back the old settings, as the rollback guide says to.

Replaces: §26, A9, R7, R26.

Limits: The digital.gov guide's style page says not to define what is
obvious to the reader, such as an agency's name in that agency's reply
to a letter (https://digital.gov/guides/plain-language/writing/style).
Write for this reader at this point in the text. In a reply the reader
has supplied the context, and restating it is §26 (habit 45).

## Document shape

### 22. Answer first when the reader asked; otherwise state the problem, then the answer

Source: Garner, ABA Journal column on putting the bottom line up front,
January 2026 (verified); Garner, "How to Frame a Legal Issue: Part II"
(verified); Microsoft Writing Style Guide, "Get to the point fast"
(verified); digital.gov plain language guide, "Organize" (verified);
Google developer documentation style guide, "Tone" (verified);
Williams and Bizup, *Style*, lesson "Framing Documents" (known).

A reader who asked a question wants the answer. A reader who did not
ask cannot weigh an answer until they know the problem. Either way,
put your claim and your reason in the first few sentences, so that a
reader who stops there knows what you think and why. Then say what
each option costs, in numbers if you have them.

Weaker:

> This note looks at our backup setup and some options going forward.

Better, when nobody asked:

> The nightly backup job failed on three of the last seven nights,
> because its disk fills up on busy nights. Each failure leaves about
> 40 GB of customer uploads with no second copy until the next run
> succeeds. We should move the backups to a second disk: a 4 TB disk
> costs about $100, and an engineer needs about an hour to install it.

Better, when someone asked whether to buy the disk:

> Yes. The backup job failed on three of the last seven nights because
> its disk was full, and a second disk costs about $100.

Replaces: §4, §26, A8, R16, R27.

Limits: Garner says the answer comes first only when the reader posed
the question; for anything else he frames the problem first, in a few
short sentences. Microsoft and Google put the most useful information
first in documentation, where the reader arrives with a task. Frame the
problem in a sentence or two; a long run-up is §4.

### 23. Write headings that state the section's point

Source: Federal Plain Language Guidelines, section II.c (verified);
digital.gov plain language guide, "Headings" (verified); Garner, *Legal
Writing in Plain English*, section 4 (title verified); Google developer
documentation style guide, "Headings" (verified); Microsoft Writing
Style Guide, "Headings" (verified).

Readers scan headings to find the section they need. A heading such as
"Overview" or "Considerations" fits any document, so it helps no one
find anything.

Weaker:

> Overview; Key Considerations; Next Steps

Better:

> How the importer handles a bad row; Restore a backup to a spare
> server; Open questions about the cache size

Replaces: §20, §24, R27.

Limits: The Federal guidelines rank question headings as the most
useful. R27 reports a trope list that counts headings opening with
What, Why or Where as a tell on their own; R27 itself does not count
them as tells, since "What changed" is an ordinary heading. Google
starts a task heading with a bare verb and Microsoft with "To", so
follow the house guide. Do not
repeat the heading in the first sentence (§24).

### 24. Write about the subject, and describe the document only where the reader cannot see its shape

Source: Pinker, "Why Academics Stink at Writing", section on
metadiscourse (verified); Garner, *Legal Writing in Plain English*,
section 27 (title verified); Guberman, *Point Made*, chapter 14 (title
verified); digital.gov plain language guide, "Organize" (verified).

A sentence about the document delays the content and tells the reader
what they can already see. Pinker suggests posing the question in place
of announcing the topic.

Weaker:

> This section discusses how retries work. As we will see, the options
> are compared at the end.

Better:

> The client retries a failed request up to three times and waits 1, 2
> and then 4 seconds between tries.

Replaces: §25, A4, A8, R27.

Limits: Garner, Guberman and the digital.gov guide all support a short
roadmap or summary at the top of a long document whose structure the
reader cannot see. In a short text, cut it. When the reader needs to
know where a topic continues, give the place plainly, as A4 says: "Part
2 covers network failures."

### 25. End on the last new fact

Source: Gopen and Swan, the section on the stress position (verified;
this page extends it from sentences to sections); Zinsser, *On Writing
Well*, chapter "The Lead and the Ending", as summarized in LitCharts
(known).

A closing summary repeats what the reader has just read, in the place
where the reader gives the most weight. Stop when the new material
runs out, so the last sentence is one the reader can use.

Weaker:

> With these steps in place, the migration is well on its way. Overall,
> the new database sets the stage for future growth.

Better:

> Count the migration as finished when every service reads from the new
> database, no service has written to the old database for seven days,
> and you have restored a backup of the new database to a spare server
> and checked the restored data against the live database.

Replaces: §2, §13, A4, R16.

Limits: In his last chapters, Guberman recommends a parting thought and
a separate conclusion for a long brief, and a long document can use one
the same way. In commits, replies, pull request descriptions and short
docs, end on the last fact.

### 26. Write a procedure as a numbered list, and keep reasoning in sentences

Source: Google developer documentation style guide, "Procedures"
(verified); Microsoft Writing Style Guide, "Lists" (verified);
digital.gov plain language guide, "Lists" (verified); Garner, *Legal
Writing in Plain English*, sections 34 and 43 (title verified).

Someone following a procedure checks off each step, so a numbered
list fits it. Reasoning does not: a writer who puts reasoning in a
list leaves out the "because" and "so" that join one point to the
next.

Weaker:

> To replace the filter cartridge, turn off the pump, open the
> pressure-release valve, wait for the water to stop, unscrew the
> housing, swap the cartridge and tighten the housing by hand.

Better:

> To replace the filter cartridge:
>
> 1. Turn off the pump.
> 2. Open the pressure-release valve on the filter housing, and wait
>    until no more water comes out.
> 3. Unscrew the housing.
> 4. Lift out the old cartridge.
> 5. Push the new cartridge into place.
> 6. Tighten the housing by hand.

Replaces: §19, R16.

Limits: Google allows a procedure of one step to be a sentence.
Microsoft suggests two to seven items, introduced by a sentence or a
heading, and the digital.gov guide warns that readers pay less attention to lists when a document uses
too many. Numbering inside a sentence suits reasons the reader must keep count
of (habit 34).

### 27. Put cases that depend on several conditions in a table

Source: Federal Plain Language Guidelines, section III.d.3 (verified);
digital.gov plain language guide, "Design" (verified); Guberman, *Point
Made*, chapter 47 (title verified).

When the outcome depends on two or more conditions, a sentence makes the reader keep track of every branch at once. In a table each reader finds the
one row that applies.

Weaker:

> If the account is active and the invoice is overdue, send a reminder,
> but if it is more than 30 days overdue and the account is active,
> suspend the account, and if the account is closed, do nothing.

Better:

> | Account | Invoice | Action |
> |---|---|---|
> | Active | Up to 30 days overdue | Send a reminder |
> | Active | More than 30 days overdue | Suspend the account |
> | Closed | Any | Do nothing |

Replaces: §19, R4.

Limits: For two cases, a sentence with "if" is shorter than a table.

### 28. Keep a label only when the label is itself information

Source: Microsoft Writing Style Guide, "Headings", on run-in headings
such as Note and Tip, and "Lists", on term lists (verified).

"Warning:" tells the reader there is a risk before they read the
sentence. A label such as "One caveat:" or "The upshot:" tells them
nothing the sentence itself would not.

Weaker:

> Net effect: clearing the cache logs out every user.

Better:

> Warning: clearing the cache logs out every user.

Replaces: §19, A2.

Limits: A2 already exempts forms, changelogs and lists whose format
requires labels, and a severity label in code review such as "Nit:" is itself
information, so it stays (habit 44). Bold on the label of every item in a
list is §19.

## Arguing a point

### 29. Define each term before you argue with it

Source: Federal Plain Language Guidelines, section III.a.3.iii, on
definitions (verified); Pinker, "Why Academics Stink at Writing", on
the curse of knowledge (verified).

If your readers use a word in different senses, each reader checks your
argument against their own sense of it. Say which sense you mean
before you use the word in the argument. For a term the reader may not know, say
in one plain sentence what the thing does, as in "a load balancer
passes each incoming request to one of several servers".

Weaker:

> Last Tuesday's slowdown was clearly an outage.

Better:

> In this report, I count the service as down when more than half of
> its health checks fail for five minutes in a row. The team disagrees
> about whether last Tuesday's slowdown was an outage. During Tuesday's
> twelve minutes of slow responses, fewer than half of the health
> checks failed, so by this definition the service was up.

Replaces: no catalog tell.

Limits: Define a term once, where it first appears. Repeating a
definition the reader has just read is §26.

### 30. Give the other side's reason in its own terms, then answer it

Source: Garner, *Legal Writing in Plain English*, section 30 (title
verified); Guberman, *Point Made*, chapter 10, on conceding bad facts
(title verified); Google engineering practices, "Handling reviewer
comments", which says an author should understand the reviewer's point
before disagreeing with it (verified; a loose fit, since it is about
code review).

Someone who favors the other option will not move until you have
answered the reason they hold. Stating it in their words shows that you
answered the real reason.

Weaker:

> Retrying a failed request immediately is a mistake.

Better:

> A client should wait a short random delay before it retries a failed
> request. A programmer who makes the client retry at once has a good
> reason: most failures are brief, and the request usually succeeds the
> second time. When the failure was brief, though, the client loses
> only a few hundred milliseconds by waiting. And when the server fails
> because it is overloaded, every client that got an error retries at
> the same moment, so the server receives the same burst of requests
> again. If each client waits a random delay, the retries reach the
> server spread out over time.

Replaces: §5.

Limits: Answer the reason in full. §5 flags an objection that is
raised and then dropped, and leaves alone one that the text attributes
and answers.

### 31. Follow a general claim with one case, and say what causes what

Source: Strunk, rule 12 (verified); Federal Plain Language Guidelines,
section III.d.1, on examples (verified); digital.gov plain language
guide, "Style" (verified); Guberman, *Point Made*, chapter 6, "Show,
Not Tell" (title verified).

A case with numbers lets the reader check the general claim, and
stating the cause lets them see why the claim is true.

Weaker:

> Salt affects the boiling point of water, which plays a role in
> cooking time.

Better:

> Dissolved salt raises the boiling point of water in proportion to
> the amount of salt in each liter. A tablespoon of table salt, about
> 18 grams, in four liters of pasta water raises the boiling point by
> less than a tenth of a degree Celsius, so the salt changes the taste
> of the pasta and barely changes the cooking time.

Replaces: §14, R10.

Limits: One case with numbers is enough. Three parallel cases where one
would do are §6.

### 32. When you compare two things, say which part matches which

Source: Guberman, *Point Made*, chapter 35, "Examples and Analogies"
(title verified); Orwell's questions on whether an image is fresh
(verified); Google developer documentation style guide, "Write inclusive
documentation", which says not to use metaphors (verified).

An analogy helps only if the reader can tell which part of the
familiar thing stands for which part of the new one. Choose a familiar
thing whose parts relate to each other the way the new thing's parts
do, and spell out the matches.

Weaker:

> A database index is like a map for your data.

Better:

> A database index works like the index at the back of a cookbook. At
> the back of a cookbook, each ingredient is listed with the numbers of
> the pages it appears on. In a database index, each value in a column
> is stored with the locations of the rows where it appears. With
> either one, you can find every match without reading every page or
> every row.

Better:

> A write-ahead log works like the ticket spike in a restaurant
> kitchen. A cook spikes each order ticket before starting the dish,
> and the database writes each change to the log before it changes the
> table. If the cook is called away, a replacement reads the tickets on
> the spike and makes each dish that was never served; if the database
> crashes, it reads the log and applies each change that never reached
> the table.

Replaces: §3, A1, A5.

Limits: Google's guide says not to use metaphors in documentation. A mapped analogy is less likely than a metaphor to leave the reader
guessing which part matches which, but in reference docs describe
the mechanism and leave the analogy out. Use one in a tutorial or an
argument, where the reader lacks a model of the new thing.

### 33. Make a series parallel, and put in it only separate facts

Source: Strunk, rule 15 (verified); Garner, *Legal Writing in Plain
English*, sections 8 and 16 (title verified); Federal Plain Language
Guidelines, section III.a.3.ii, on doublets and triplets (verified);
digital.gov plain language guide, "Lists" (verified).

Items of equal rank in the same grammatical form are easy to compare.
When an item is there only for rhythm, the reader looks for a fact
that is not there.

Weaker:

> The new router is faster, simpler and smarter.

Better:

> The new router is three times as fast (900 megabits per second
> against 300), has one settings page in place of four, and moves each
> device to whichever Wi-Fi band is less busy.

A parallel pair can also state a distinction, followed by one case that
applies it:

> Baking soda needs an acid in the batter, such as buttermilk or
> yogurt, to produce carbon dioxide. Baking powder already contains an
> acid, so a batter made with plain milk needs baking powder.

Replaces: §6, A3.

Limits: Three items are fine when the meaning has three parts (§6).
Two short sentences of the same shape, the second limiting the first's
scope, are A3. No source addresses that shape; the catalog's own advice
is to state the limit once, in whatever shape the sentence needs.

### 34. Number reasons in a sentence only when the reader must keep count

Source: Guberman, *Point Made*, chapters 2 and 16 (title verified);
Gopen and Swan, whose own revision uses "first" and "second" and the
flag word "both" (verified); Federal Plain Language Guidelines, section
III.b.4 (verified).

When a passage has a fixed number of reasons and the reader will refer
back to them, a number on each lets the reader keep track of them.

Better:

> Three things block the merge. First, the migration has no down
> step. Second, the new endpoint has no rate limit. Third, the new
> setting has no default for existing installs.

Replaces: no catalog tell.

Limits: R27 reports prose numbered "The first... The second..." as a
rising trope, and marks an opener that announces a count *weak alone*:
it is a tell only when other tells appear in the same passage. Count
only when the items are separate and the reader will refer back, as an
author does when they reply "fixed the first". Do not count two
items the reader can see at a glance. In a procedure, use a numbered
list (habit 26).

### 35. List what everyone agrees on, then argue the question that is left

Source: Dennett, *Intuition Pumps and Other Tools for Thinking*,
Rapoport's rules, which say to list the points of agreement and only
after that to offer any rebuttal (verified, in the extract that *The
Observer* printed).

Once the undisputed points are listed, the questions still in dispute
are the only ones you need to argue, and the rest of the document can
be about them.

Better:

> Both teams agree that customers must see a new price on the product
> page after staff change it, and both teams accept a delay of up to
> ten seconds. They disagree only about whether customers may see the
> old price for five minutes when staff lower a price during a sale.

Replaces: §5.

Limits: List only points the parties have stated. A position nobody
took, argued against anyway, is §5.

## Evidence

### 36. Give the facts before any judgment word

Source: Strunk, rule 12 (verified); Guberman, *Point Made*, chapter 6,
"Show, Not Tell" (title verified); Pinker, "Why Academics Stink at
Writing", on classic style, in which the writer points the reader at
the thing so she can see it for herself (verified; a loose fit, since
Pinker does not discuss judgment words).

Facts given in order let the reader judge how serious the event was. When you need to say what went wrong, give the
grounds in the same sentence: "the script does not check free disk
space before it starts" in place of "the script is fragile".

Weaker:

> The database migration was a disaster.

Better:

> The migration script started at 02:00 and had copied 60 percent of
> the rows by 02:40. At 03:10 the database server's disk filled up. We
> finished the rollback at 07:30, an hour after our online store's
> 06:30 opening time.

Replaces: §13, R5, R20, R23.

Limits: Garner (*Legal Writing in Plain English*, section 23) and
Guberman (*Point Made*, chapter 7) warn against dates and times that
do not matter. Give exact times only when the sequence is the
evidence, as in an incident timeline; elsewhere "early that morning"
will do.

### 37. Hedge with a size or a condition

Source: Pinker, "Why Academics Stink at Writing", section on hedging
(verified); Guberman, *Point Made*, chapter 33, on a confident tone
(title verified).

If you hedge everything, the reader cannot tell real doubt from habit.
Give each hedge a size or a condition, such as "roughly 50 MB" or
"on files over 1 GB". The form Pinker prefers states the size of the
effect and how sure you are, with no hedge word at all.

Weaker:

> It could potentially be the case that the image cache might be
> contributing to some memory growth.

Better:

> The app's memory use grows by roughly 50 MB an hour. The image cache
> is probably the cause: when I turned the cache off, memory use
> stopped growing. With the cache off the app also reloads every image
> from disk, though, so I changed more than one thing in that test.

Replaces: §9, §23, R9, R18.

Limits: Keep a qualifier the meaning needs. Pinker accepts "on average"
where readers would otherwise take a tendency for a law, and §9 keeps
scope statements, safety notices and real corrections. To say how
you would settle the doubt, see habit 52.

### 38. When you quote a source, say what the quotation means for the reader's case

Source: Garner, *Legal Writing in Plain English*, section 29 (title
verified); Guberman, *Point Made*, chapters 19 and 30 (title verified).

A quotation in the source's terms leaves the reader to work out what
it means for them. Say it in the reader's terms, and keep the quoted
words few.

Weaker:

> According to the manufacturer's documentation, the valve "must be
> serviced at intervals not exceeding 500 hours".

Better:

> If your pump runs eight hours a day, service the valve about every
> two months. The manual sets a limit of 500 hours between services,
> and 500 hours at eight hours a day is about 62 days.

Replaces: §17, R22, R24.

Limits: Prefer a few quoted words inside your own sentence to a block
quotation; if you do quote a block, say first how it supports your
point. Check every quotation and citation against its source (R22).

### 39. Before you trust a count, find out how many cases could have been counted

Source: CDC, *Principles of Epidemiology in Public Health Practice*,
lesson 1, section 5, which says counts must be put in the context of
the population they came from, and compares two states of different
size by their rates (verified).

If people use one version of an app in more sessions than another,
that version sends more crash reports even when it crashes no more
often per session. Compare rates, such as crashes per thousand
sessions.

Better:

> The app crashes less often on version 5.2 than on 5.1, even though
> most of this week's crash reports came from 5.2. Eighty percent of
> this week's sessions ran on 5.2, so most reports would come from 5.2
> even if the app crashed as often on 5.2 as on 5.1. Per thousand
> sessions, the app crashed 1.1 times on 5.2 and 1.3 times on 5.1.

Replaces: no catalog tell.

Limits: If you do not know the denominator, give the count, say that
the rate is unknown, and do not compare.

### 40. Write "I" when your own observation is the evidence

Source: APA Style, "First-Person Pronouns" (*Publication Manual*, 7th
edition, section 4.16), which says to use first person to describe
your own work and not to refer to yourself in the third person, since
the reader may not know who did what (verified).

A reader can weigh what you saw only if they know you saw it. Say "I
saw", and say when and what.

Weaker:

> It was observed that the clock-drift alarm did not fire.

Better:

> Last March I watched the clock-drift alarm stay silent while the
> clocks on both of our database machines were four seconds fast. Both
> machines set their clocks from the same time server, which was
> itself four seconds fast. The alarm compared the two machines' clocks
> with each other and fired only when they differed, so it never
> fired.

Replaces: §11, R5.

Limits: Use "I" for what you did and saw, and write the rest about the
subject. "I think" before every claim is a hedge (habit 37).

## Genres

### 41. Commit message: a subject line that says what the commit does, and a body that says why

Source: Beams, "How to Write a Git Commit Message" (verified); Pope, "A
Note About Git Commit Messages" (verified); the git project,
SubmittingPatches, "Describe your changes well" (verified).

The subject line shows up alone in one-line logs, and the body is
where a later reader learns why the code is the way it is. The
conventions:

- a subject line of about 50 characters, 72 at most, with no period;
- the imperative mood, so the subject completes "If applied, this
  commit will";
- a blank line, then a body wrapped at 72 columns;
- in the body, the problem with the current code in the present tense,
  why this fix, the alternatives considered and any side effects; the
  diff already shows how;
- enough context to read without the linked thread;
- bullet points, if any, marked with a hyphen or an asterisk; agree on
  any other markup with your team.

If the change takes too long to describe, split the commit.

Weaker:

> Updated retry logic for improved reliability and robustness
>
> Refactored the upload client to enhance error handling, carefully
> preserving existing behavior.

Better:

> Retry uploads that fail with a 503
>
> The storage service returns 503 when it sheds load, and the upload
> client treats that as a permanent failure, so users see an error for
> a request that would succeed a second later. Retry up to three times
> after a random delay of 1 to 4 seconds. Uploads that get any other
> server error still fail at once, since the service does not ask
> clients to retry those.

Replaces: §25, A9, R15, R17.

Limits: Beams capitalizes the subject; the git project writes "area:
description" with a lowercase word after the colon. Follow the
project's log. Run scripts/tell_lint.py with `--plain` on a commit
message, so that it treats Markdown syntax as a tell.

### 42. Pull request description: what the change does on the first line, then the problem, the approach and its shortcomings

Source: Google engineering practices, "Writing good CL descriptions"
(verified); Google documentation guide, "Documentation Best Practices"
(verified).

The first line says exactly what the change does and stands alone in
the history. The body gives the problem, why this approach, and what the
change does not do. Links break over time, so include the context a reader needs, plus
bug numbers and benchmark results. Reread the description before
merging, because reviewers often ask for changes that leave the
description out of date.

Weaker:

> Fix bug
>
> Addressed reviewer feedback and improved performance.

Better:

> Cache parsed config files between requests
>
> Every request parsed the 400 KB config file again, which took about
> 30 ms of each request's 45 ms. The parsed config is now kept in
> memory and reloaded when the file's modification time changes. In a
> local benchmark, median request time fell from 45 ms to 16 ms. A
> config change now takes effect on the next request after the file is
> saved, which is how the server behaved before this change. We chose
> an in-memory copy over an external cache to avoid adding a dependency.
> The first request after a server restart still parses the file.

Replaces: §13, §25, R17.

Limits: Give the number behind every performance claim, or drop the
claim (R17). Update the documentation in the same change as the code.

### 43. README: what the package is and how to use it, first

Source: Google documentation guide, "READMEs" and "Documentation Best
Practices" (verified); Google developer documentation style guide,
"Highlights" and "Future features" (verified); Microsoft Writing Style
Guide, "Get to the point fast" (verified).

People open a README to learn what the package does, whether it
fits their need, and how to start. Give those first:

- one or two sentences on what the package is for;
- a command or code sample that runs;
- who maintains it, and whether it is deprecated or meant only for
  internal use;
- links to fuller documentation in place of copies of it.

Address the reader as "you", use sentence-case headings, put
procedures in numbered lists, and delete what is out of date. Leave out
features that do not exist yet.

Weaker:

> Welcome to the toolkit! This powerful, flexible library is designed
> to revolutionize the way you handle dates.

Better:

> This library parses dates written in 14 common formats and returns a
> standard timestamp. Install it with `pip install dateparse-lite`,
> then call `parse("3 March 2026")`.

Replaces: §13, §16, §20, §25, A10, R16.

Limits: Google's guide calls duplication a fault: link to the
reference docs and keep the README short.

### 44. Code review comment: point at the problem in the code, say why, and label how much it matters

Source: Google engineering practices, "How to write code review
comments" (verified).

The author needs to know what is wrong, what harm it does, and whether
the comment blocks the merge. Comment on the code and leave the person
out of it. Point out the problem and let the author choose the fix,
unless a direct suggestion helps more. Label optional comments "Nit:",
"Optional:" or "FYI:". If the code needed an explanation, ask for
clearer code or a code comment, so later readers get it too.

Weaker:

> Great work! Maybe consider possibly handling errors here?

Better:

> When the parse fails, this returns before it closes the file, so a
> long import leaks one file handle per bad row. Closing the file in a
> `finally` block would fix that.

Better:

> Nit: `retries` would match the name of the command-line flag.

Replaces: §9, §22, A7.

Limits: Google asks reviewers to praise good work and to say what
makes it good. A7 flags a stock compliment that opens a reply in place
of the answer; praise that says what the author did well is not that
tell.
"Nit:" is meant as a label (habit 28).

### 45. Reply in a thread: answer the question first, then give only what the reader lacks

Source: Garner, ABA Journal column on putting the bottom line up front,
January 2026 (verified); Google engineering practices, "Handling
reviewer comments" (verified).

The person who asked already knows the background. Answer, then add
only the reasoning that could change their mind and any fact they do
not have. If you disagree, give your reasons and the trade-offs. If the
question shows the code is unclear, fix the code or add a comment and
say so in the reply.

Weaker:

> Great question! To recap, the upload was failing because the storage
> service returns 503 under load. After investigating several options,
> I think we should probably add a retry.

Better:

> Yes, I'll add the retry in this pull request. The service returns 503
> only when it sheds load, so a retry a second later usually succeeds.

Replaces: §22, §26, A7.

Limits: Replies are permanent and other people read them, so never
answer in anger, and keep the reply readable by someone who sees it
alone.

### 46. Plan or design doc: state the context and the goals, then the design and the alternatives

Source: Ubl, "Design Docs at Google" (verified); Federal Plain
Language Guidelines, sections III.a.1.iv and III.d.3 (verified);
Garner, ABA Journal column on putting the bottom line up front,
January 2026 (verified).

The reader of a design doc is deciding whether the approach is right
before code exists. Give them:

- the context and scope: a short, factual account of the setting and
  what is being built;
- goals, and non-goals (reasonable options that the authors leave out
  on purpose, though a reader might expect them);
- the design, overview first, with the trade-off behind each decision;
- the alternatives considered, each with the reason it was rejected;
- cross-cutting concerns such as security, privacy and monitoring.

Frame the problem before the proposal (habit 22), state requirements
with "must" (habit 7), and put conditional behavior in a table (habit
27).

Weaker:

> This document outlines our comprehensive approach to modernizing the
> notification system and setting the stage for future growth.

Better:

> Notifications go out from a single server that sends about 2 million
> emails a day, and a restart drops any email still in its queue. This
> design moves the queue to the database, so a restart loses nothing.
> Non-goal: SMS delivery, which the team expects to add next year and
> which this design does not cover.

Replaces: §5, §13, §25, A3.

Limits: Ubl's advice is to skip the doc and write the code when there
are no trade-offs to record. He suggests 10 to 20 pages for a large
project and 1 to 3 for a small one; for a doc much longer than that, he
says splitting the problem may make sense. Rejected alternatives belong
in their own section, attributed and answered (§5).

## Habits with no published source

The habits in this section come from an earlier agent's reading of sample
documents the repository owner admires. No published source read for
this page states any of them, though an entry may name sources that
make a related point. They count for less than the sourced entries
above. Do not flag a draft only because it departs from one of them.

### 47. State the mistaken belief before you correct it

Unsourced.

Related sources: in rule 11, Strunk keeps "not" for denial and contrast
(verified), and in *Legal Writing in Plain English*, section 30, Garner
tells writers to deal forthrightly with counterarguments (title
verified). Neither says to state the belief before you correct it.

If you only deny a belief, the reader has to guess what you are
correcting. State it first, in the words of people who hold it.

Weaker:

> A higher-wattage charger will not damage your laptop.

Better:

> You may have heard that a charger rated for more watts than your
> laptop needs will overload the laptop. But the laptop draws only the
> power it needs, so a 60-watt laptop on a 100-watt USB-C charger uses
> at most 60 watts.

Replaces: §1, §5.

Limits: Correct only a belief your reader may hold. A belief nobody
holds is §5, and a contrast built on one is §1.

### 48. Grant that the conclusion would follow, then show that the premise is false

Unsourced.

Related source: the Internet Encyclopedia of Philosophy entry
"Validity and Soundness" defines a sound argument as a valid one whose
premises are all true, and says the premises must be checked against
the facts once the form is valid (verified). It says nothing about
how to write the reply.

When someone argues from a premise you think is false, agree that
their conclusion would follow if the premise were true, then give the
evidence against the premise. The reader then knows which fact you and
the other side disagree about.

Weaker:

> Adding memory to the database server will not help.

Better:

> If the database server were running out of memory, adding more would
> make the slow queries faster. But at peak load the server uses 9 of
> its 32 GB, and the whole orders table, at 4 GB, already fits in
> memory. The queries are slow because the customer ID column has no
> index, so the database reads every row of the orders table for each
> query.

Replaces: no catalog tell.

Limits: Grant the conclusion and dispute the premise only when the other
side's reasoning is sound and only a fact is wrong. If a step of the
reasoning fails too, say which step.

### 49. Test the opposing rule on one case, then give a condition the reader can apply

Unsourced.

Apply the rule you oppose to one of its own examples, or to a case you
construct, and say what someone who followed the rule would do. Then
state your own condition in a form the reader can check against a new
case.

Better:

> Build time is the wrong test for deciding which pages to cache. Under
> the proposed rule, the server caches any page that takes more than a
> second to build. The account balance page takes two seconds, so the
> server would cache it, and a customer who had just made a transfer
> would see the old balance. Cache a page only when the information on
> it stays the same for longer than the server keeps the cached copy.
> By that test the server should cache the opening-hours page, which
> staff edit only when the hours change, and should leave the balance
> page uncached.

Replaces: no catalog tell.

Limits: One case is enough when the rule plainly applies to it. If the
other side can call your case unusual, pick one from their own
examples.

### 50. When two changes happened together, separate them before you credit either

Unsourced.

Two changes in the same week cannot be told apart from the result
alone. Say so, then describe a test that changes one thing at a time.
An example from another field, where the reader favors neither change,
can show the same problem; say which
part of it matches which part of your case (habit 32).

Better:

> We cannot tell from build times alone why our builds got slower,
> because in the same week we moved to a new continuous integration
> provider and added 400 integration tests. A runner who buys new shoes
> in the same week she switches to a hillier route cannot tell from her
> times whether the shoes or the hills slowed her down. Our new
> provider corresponds to her shoes, and our new tests to the hills. To
> measure the provider alone, we can build last month's commit, which
> has none of the new tests, on both providers and compare the times.

Replaces: no catalog tell.

Limits: In reference documentation, skip the analogy (habit 32) and state the
two changes and the test.

### 51. Say how many cases you checked, how many showed the result, and where you did not look

Unsourced.

Related source: PRISMA 2020, checklist items 6 and 16a, requires the
authors of a systematic review to list every source they searched and to
report the counts from the records identified to the studies included
(verified). No item requires the authors to say where they did not
search.

"I found it in six repositories" means little without the total you
searched, and the reader cannot tell what your search did not cover unless you say
so.

Weaker:

> The old logging library is used in several places across the
> codebase.

Better:

> Six of our 212 repositories import the old logging library; I
> searched all 212. I did not search scripts that people keep outside
> version control, so some of those may import the library too.

Replaces: §23.

Limits: Say what you did not search once, plainly. Adding caveat after caveat about it is §9.

### 52. When you are unsure, say how you would find out

Unsourced.

A hedge tells the reader how sure you are. Naming the check that would
settle the question also tells them what would change your mind and
when they will know.

Weaker:

> I'm not sure whether the image cache causes the memory growth; it's
> hard to say without more investigation.

Better:

> I do not yet know whether the image cache causes the memory growth.
> After an hour of use I will take a heap dump, a snapshot of
> everything in the app's memory, and check whether cached images take
> up all of the extra 50 MB. If they take up less, something else is
> growing too.

Replaces: §23.

Limits: Name a check you can run. If no check is possible, say so, and
give your best estimate with its size (habit 37).

## Sources

- George D. Gopen and Judith A. Swan, "The Science of Scientific
  Writing", *American Scientist* 78 (1990). Reprint read at
  https://cseweb.ucsd.edu/~swanson/papers/science-of-writing.pdf
- George Orwell, "Politics and the English Language" (1946).
  https://www.orwell.ru/library/essays/politics/english/e_polit
- William Strunk Jr., *The Elements of Style* (1918 text, Project
  Gutenberg 37134). Rule numbers are from this edition; later Strunk
  and White editions renumber them.
  https://www.gutenberg.org/files/37134/37134-h/37134-h.htm
- *Federal Plain Language Guidelines* (March 2011, revised May 2011),
  cited by section number.
  https://www.fai.gov/sites/fai/files/2016-12-22-Federal-Rulemaking-VAAR-FederalPLGuidelines.pdf
- digital.gov plain language guide, the successor to
  plainlanguage.gov. https://digital.gov/guides/plain-language/
- Bryan A. Garner, *Legal Writing in Plain English*, 3rd edition
  (University of Chicago Press, 2023). Table of contents only.
  https://chicagoreference.com/ucp/books/book/chicago/L/bo199200593.html
- Bryan A. Garner, "How to Start a Sentence", *ABA Journal*, December
  2017. https://abajournal.com/magazine/article/how_to_start_a_sentence
- Bryan A. Garner, "How to Frame a Legal Issue: Part II", *ABA
  Journal*, February 2023.
  https://abajournal.com/magazine/article/how-to-frame-a-legal-issue-part-ii
- Bryan A. Garner, column on putting the bottom line up front, *ABA
  Journal*, January 2026.
  https://www.abajournal.com/columns/article/should-the-bottom-line-be-up-front-only-with-context-says-bryan-garner
- Ross Guberman, *Point Made*, 2nd edition (Oxford University Press,
  2014). Table of contents only.
- Steven Pinker, "Why Academics Stink at Writing", *The Chronicle of
  Higher Education*, September 2014; and the APS Observer's report of
  his 2015 lecture on the curse of knowledge.
  https://www.psychologicalscience.org/observer/the-curse-of-knowledge-pinker-describes-a-key-cause-of-bad-writing
- Joseph M. Williams and Joseph Bizup, *Style: Lessons in Clarity and
  Grace*, 13th edition (Pearson, 2021). Only the lesson titles were
  read, and no title states the habit it is cited for, so each citation
  is marked known: the citations come from secondhand accounts of the
  lessons, which are not named here.
- Google developer documentation style guide.
  https://developers.google.com/style
- Microsoft Writing Style Guide.
  https://learn.microsoft.com/en-us/style-guide/welcome/
- Chris Beams, "How to Write a Git Commit Message" (2014).
  https://cbea.ms/git-commit/
- Tim Pope, "A Note About Git Commit Messages" (2008).
  https://tbaggery.com/2008/04/19/a-note-about-git-commit-messages.html
- The git project, Documentation/SubmittingPatches.
  https://git-scm.com/docs/SubmittingPatches
- Google engineering practices documentation: "Writing good CL
  descriptions", "How to write code review comments", "Handling
  reviewer comments". https://google.github.io/eng-practices/
- Google documentation guide: "READMEs" and "Documentation Best
  Practices". https://google.github.io/styleguide/docguide/
- Malte Ubl, "Design Docs at Google" (2020).
  https://www.industrialempathy.com/posts/design-docs-at-google/
- Daniel C. Dennett, *Intuition Pumps and Other Tools for Thinking*
  (W. W. Norton, 2013). The extract printed in *The Observer*, 19 May
  2013, read in the reprint at 3 Quarks Daily.
  https://3quarksdaily.com/?p=18487
- Centers for Disease Control and Prevention, *Principles of
  Epidemiology in Public Health Practice*, 3rd edition, lesson 1,
  section 5. https://archive.cdc.gov/www_cdc_gov/csels/dsepd/ss1978/lesson1/section5.html
- Matthew J. Page and others, "The PRISMA 2020 Statement: An Updated
  Guideline for Reporting Systematic Reviews", *BMJ* 372 (2021), n71.
  https://pmc.ncbi.nlm.nih.gov/articles/PMC8005924/
- American Psychological Association, "First-Person Pronouns", APA
  Style website.
  https://apastyle.apa.org/style-grammar-guidelines/grammar/first-person-pronouns
- Internet Encyclopedia of Philosophy, "Validity and Soundness".
  https://iep.utm.edu/val-snd/
- William Zinsser, *On Writing Well*, as summarized by LitCharts.
  https://www.litcharts.com/lit/on-writing-well/summary
- H. W. Fowler on elegant variation, as summarized in Wikipedia's
  article. https://en.wikipedia.org/wiki/Elegant_variation

## Index

No habit here replaces §10 (hyphenated pairs), §21 (curly quotation
marks) or R13 (default names): each is fixed by changing the characters
or the name, and no habit of writing applies.

| Tell | Habits |
|---|---|
| §1 | 16, 47 |
| §2 | 15, 25 |
| §3 | 3, 32 |
| §4 | 9, 22 |
| §5 | 30, 35, 46, 47 |
| §6 | 18, 33 |
| §7 | 20 |
| §8 | 15, 19 |
| §9 | 4, 37, 44 |
| §11 | 8, 11, 40 |
| §12 | 1, 19 |
| §13 | 25, 36, 42, 43, 46 |
| §14 | 2, 31 |
| §15 | 15 |
| §16 | 1, 9, 43 |
| §17 | 38 |
| §18 | 6 |
| §19 | 26, 27, 28 |
| §20 | 23, 43 |
| §22 | 9, 44, 45 |
| §23 | 37, 51, 52 |
| §24 | 18, 23 |
| §25 | 24, 41, 42, 43, 46 |
| §26 | 21, 22, 45 |
| A1 | 3, 32 |
| A2 | 28 |
| A3 | 16, 33, 46 |
| A4 | 24, 25 |
| A5 | 3, 11, 32 |
| A6 | 15, 16 |
| A7 | 9, 44, 45 |
| A8 | 22, 24 |
| A9 | 14, 21, 41 |
| A10 | 8, 13, 43 |
| A11 | 10 |
| R1 | 14 |
| R2 | 6, 11 |
| R3 | 11, 12 |
| R4 | 17, 19, 27 |
| R5 | 2, 36, 40 |
| R6 | 3 |
| R7 | 1, 21 |
| R8 | 16 |
| R9 | 16, 37 |
| R10 | 4, 31 |
| R11 | 1, 4, 19 |
| R12 | 2 |
| R14 | 1 |
| R15 | 41 |
| R16 | 17, 18, 22, 25, 26, 43 |
| R17 | 41, 42 |
| R18 | 4, 8, 37 |
| R19 | 1, 7 |
| R20 | 36 |
| R21 | 5 |
| R22 | 38 |
| R23 | 36 |
| R24 | 38 |
| R25 | 3, 11 |
| R26 | 12, 21 |
| R27 | 22, 23, 24 |
