# Judging a published proof

Read the whole proof before you rely on it, and write down:

- where it was published, who has reviewed it, and any correction since;
- whether the theorem says what your claim says;
- each step that you could not follow or check;
- what supports each of its assumptions: for an assumption about your code,
  the code itself or a test; for one about an outside system, the base test
  that pyramid-of-proof asks for; for any other, why you believe it.

The proof is sound for your claim if none of the cases below applies. Act
on each one that does:

- If an assumption is false, or a later correction shows that the proof is
  wrong, the proof does not apply. Continue as if there were no published
  proof.
- If the theorem is about a variant of your claim, it does not prove the
  claim by itself. If you prove the claim from it, label the claim as
  section 2 of SKILL.md says for that case. If you do not, continue as if
  there were no published proof.
- If you could not check every step, because the proof is too tricky to
  check by reading or because a step has a gap, recommend a machine-checked
  proof of the whole claim. Your human partner decides whether you write
  one.
- If an assumption has no support, tell your human partner. The proof is
  not sound for your claim until the assumption has support.

While any of these cases applies, do not label the claim published, unless
the only one is the variant and you have proved the claim from it. Give the
claim the label that its other evidence supports, by the table in section 2
of SKILL.md. If your human partner decides against a machine-checked proof,
that alone does not accept the claim: ask them whether they do.
