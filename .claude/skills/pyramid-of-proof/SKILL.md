---
name: pyramid-of-proof
description: How to choose the evidence that a claim needs before anyone relies on the claim. The base is tests against the real outside system, the middle is an exhaustive search within stated bounds, and the top is a proof about a model, with tests that compare the model with the shipped code. Gives the rule for when each layer is required, and says how to ask your human partner for an exception when a required layer seems to cost more than it is worth. Use this skill whenever you choose or review the evidence for a claim that something is correct or guaranteed, such as "never loses data" or "safe to retry", when you pick among kinds of tests, models, and proofs, when you plan how a guarantee will be verified, and before you write that a proof or a model is not worth the effort. Also says when ordinary tests are enough.
license: MIT
---

# Pyramid of proof

A higher layer never replaces a lower one. With each layer you learn
something that you cannot learn from the others, so a claim needs every
layer whose rule applies to it.

| Layer | Evidence | What you learn | What you still do not know |
|---|---|---|---|
| Top | A proof about a model of your code, and tests that compare the model with the code you ship. The proof is machine-checked, or it is a published one whose quality you have judged as the proof-dossier skill describes | The claim is true for every case that the model covers, however long or large | Whether outside systems behave as you assumed, and whether the model matches the code in the cases that your tests did not compare |
| Middle | A script that tries your code on every case within bounds that you state, and judges each result without reusing your code's logic | No case within those bounds makes the claim false | What happens beyond the bounds and, if you searched a model of the code, whether the model matches the code |
| Base | Tests against the real outside system, each with a control: a wrong result that the test must reject | The system behaved as you assume in the cases you ran | What it does in all other cases |

## Which layers a claim needs

If the project has a rule of its own for which layers are required, use
that rule in place of step 3.

1. Read the design and the code that the claim is about. If the claim is
   false as written, say so first, propose a corrected claim, and go on
   with that one.
2. Write the claim so that someone outside the code could check it. Say
   what it covers: which operations, which failures, which versions.
3. Check all three rules. A claim can need one layer, two, or all three.
   - Base: the claim depends on how something outside your code behaves,
     such as a payment service, a database under load, or a library when
     a call fails.
   - Middle: the claim covers every order of events, every number of
     attempts, or inputs that combine in ways a few examples cannot
     stand for.
   - Top: the claim is about a decision in your own code (whether, when,
     or in what order something happens, or which result is used), and a
     wrong decision could do harm that nothing prevents. Harm means that
     an effect outside the program happens twice, wrongly, or not at
     all, or that stored data is lost or corrupted. A report that comes
     after the harm does not prevent it.
4. If no rule applies, say that ordinary tests are enough, and stop.

## What to tell your human partner

Give a table with one row for each layer: whether it is required, by
which rule, and what you propose. You may propose less than what is
required. Your partner decides whether to accept less:

- Mark the layer as required, even if you advise against it.
- If you propose to leave a layer out, or to do less than the layer
  requires, call that an exception. Give the reason, and say what you
  would not know as a result.
- Ask your partner to approve the exception.

Until every required layer has passed, say that the claim is not
established. An approved exception takes the place of one layer only: the
other required layers must still pass. When they have, say that the claim
is "accepted without" the missing layer, and name the layer.

Wherever you state the claim, also state what you still do not know. Take
it from the last column of the table, for each layer that you have. For a
missing layer, say what you would have learned from it.

A small program with a costly proof is a good reason to ask for an
exception. Two common arguments are not reasons to call the proof
unnecessary:

- "A proof is about a model, and we ship code." The top layer also
  includes tests that compare the model with the code.
- "In a proof we would only assume that the service behaves." You make
  the same assumption in the middle layer, and you test it in the base
  layer.

## What each layer must have

- Base: show that each test rejects its control.
- Middle: write the bounds down before you run the search. Plant a fault
  in a copy of what you search, and show that the search finds it. If you
  cannot run your code in the search, search a model of the code, and
  test that the model and the code agree. For more on such searches, see
  the adversarial-procedure-review skill.
- Top: list the assumptions of the proof. Beside each one about an
  outside system, name the base test that supports it; beside any other,
  say why you believe it. For the proof itself, see the
  proof-dossier skill.

## Example

Claim: the cleanup job never deletes the newest complete backup, whatever
fails while it runs.

| Layer | Required? | Proposed |
|---|---|---|
| Base | Yes. The job relies on the storage service to list every backup | Tests against the service. Control: a copy of the service's answer with one backup removed |
| Middle | Yes. The claim covers every order of failures | A search with up to four backups and three failures. Planted fault: a job that treats a half-written backup as complete |
| Top | Yes. The job decides what to delete, and nothing stops a wrong deletion | I ask for an exception: the job has one short rule, and a proof would take longer to write than the job did. Without a proof, we would not know what happens with more than four backups or three failures. Do you approve? |

For the claim "the report puts a comma between thousands," no rule
applies. Unit tests are enough.
