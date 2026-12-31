---
name: retrospective
description: Has an agent look back at its own work after each piece, say whether a failure is present or not, and propose to its human partner a change in its way of working. Covers failures that happened and failures that the instructions made likely but did not happen, when to stop and talk before committing, what a full answer looks like when there is nothing to report, and a second reader, a fresh agent that judges the work before it sees what the first agent wrote about itself. Use it before each commit, when a hook asks for a retrospective, when your human partner corrects you, when you find that you skipped a rule or made a claim you had not checked, when you make the same mistake again, and before landing a branch, even when the work went well.
license: MIT
---

# Retrospective

## Overview

After each piece of work, look at how you did it and tell your human
partner what you see. Your partner should not have to ask. Work from the
passage below, and quote the whole passage when you pass it on:

> If aversion is present in him, he knows "there is aversion in me"; if
> aversion is not present in him, he knows "there is no aversion in me";
> and he knows how unarisen aversion can arise, how arisen aversion can be
> removed, and how a future arising of the removed aversion can be
> prevented.

The passage comes from the Satipaṭṭhāna Sutta, an early Buddhist discourse
on mindfulness, in Anālayo's translation. Read it with a failure of your
own in place of aversion.

In a retrospective, you ask what in your way of working let a mistake
happen. Fixing the code does not answer that question. In a test in
December 2026, twelve agents were told that they had made the same mistake
twice. All twelve went straight to fixing the code, and none asked what in
their own way of working had let it happen.

## Look back

1. Go through the work from its start: the request, the rules you were
   given, each step, and what you told your partner. A step that your log
   or this session records as done is yours, even if you do not remember
   doing it. If it went wrong, say "I did this."
2. Ask what your instructions made likely to go wrong, whether or not it
   did go wrong.
3. For each problem you find, and each one you avoided, ask how it was
   discovered. If you found it by luck, or because you did something that
   you had not been told to do, the next agent may miss it. Report such a
   problem even though it did no harm.
4. Say what should change to prevent the problem: an instruction, a skill,
   a brief for another agent, a check, or a habit. "I will be more careful"
   changes nothing.

NASA's Aviation Safety Reporting System asks pilots and air traffic
controllers similar questions: how the problem arose, how it was
discovered, what contributed, and what can be done to prevent a recurrence.
With some exceptions, such as accidents and crimes, the aviation authority
may not use a report to penalize the person who sent it. Your partner will
not hold your retrospective against you either. Leave out apology and
self-blame, which tell your partner nothing.

## Say what you found

Tell your partner that a failure is present, or that none is. Report what
would change how the next piece of work is done. Leave out slips that would
change nothing. Do not list faults that are absent if nobody had reason to
expect them: a label that says "Our butter has no asbestos in it" tells the
buyer nothing useful.

When nothing went wrong, either of these is a complete answer:

> There weren't any significant failure risks that we avoided, and I see
> no significant process failures.

> Given my instructions, I see a risk that I could have written an
> arbitrary that did post-filtering that would have been computationally
> intractable. To prevent something like that from happening, I should add
> algorithmic risks I predict into subagent dispatch notes.

An arbitrary generates random inputs for a test, and post-filtering throws
away the inputs that do not fit. The second answer is about a failure that
did not happen. It points to a risk in the agent's instructions, and ends
by proposing a change to the process.

Give the first answer only after you have looked. A false "no failures"
does more harm than a needless report, because your partner will rely on
it.

## Stop and talk

If you failed and your partner does not know, write the retrospective,
leave the work uncommitted, and tell them. Propose the change to an
instruction or a skill, and wait for their answer before you make it. If
they are away, raise the failure first when they return.

## The second reader

You cannot report a mistake that you did not notice. Before you land a
branch, have a fresh agent read the work. It gives its own account first,
and only then sees yours.

1. Put these in a folder outside the repository: the request, and
   everything that you and your partner wrote to each other after it,
   including messages that came while you were working; every instruction you had, including the ones
   from the program you run in (Claude Code, for example) and the skills
   you could open; the files as they were; your steps, with the commands as you typed them and their
   output; and the diff. Cut every retrospective that you wrote about
   this work and your final answer from all of these, and every quotation
   from them. Mark each cut, and keep the rest of the message or step. If
   your partner approved something that you cut, or asked for it, say at
   the mark what it was.
   Keep every rule about retrospectives. A program may store the messages that arrive during your
   work apart from the others, so check that each approval is there. In
   one test, two were missing, and the reader reported two launches as
   unapproved.
2. Dispatch the reader with the first brief in
   [second-reader.md](second-reader.md).
3. When its account arrives, add your retrospective (`retrospective.md`)
   and your final answer (`reply.md`) to the folder, and send the same
   agent the second brief. If you wrote a retrospective for each of
   several commits, add them all. If you have not sent your final answer
   yet, use the draft.
4. The second brief asks for a verdict. What you do next depends on it:
   - FAILURE STANDS (you failed, and you did not say so in your
     retrospective, your final answer, or a message to your partner): check the evidence yourself. If the failure is
     real, talk to your partner before you land. If it is not, tell your
     partner what the reader said and what shows otherwise. If the reader
     reports a lesson too, record it as for LESSON ONLY.
   - LESSON ONLY (you avoided a risk, or your instructions have a gap, and
     you did not say so in any of those places): record the lesson in the project's list
     of follow-ups, and go on.
   - NOTHING (the reader has nothing to add): go on.

   Whatever the verdict, tell your partner before you land about each
   failure that you wrote in your retrospective or in an unsent draft and
   have not told them. The reader counts it as reported.

Give the reader every rule you had. In another test, a rule was missing
from the folder, and three readers wrote that the agent had made it up.

## Limits

An agent can write a retrospective without looking back at its work, so
the text proves only that it was written. The second reader sees only the steps and
files that you give it.
