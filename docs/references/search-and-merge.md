# Sources for the class search and the balanced union

Read on 2026-12-23 for task T08c. "Read" means the page itself was read.
Knuth's book was not read, so what it says is taken from the pages named.

## 1. Binary search with power-of-two step sizes

Orson Peters, "Bitwise Binary Search: Elegant and Fast",
https://orlp.net/blog/bitwise-binary-search/. Read.

- The search holds one position and adds a step size that halves each
  time, from the largest power of two down to 1. For n = 2^k - 1 entries
  it makes exactly k comparisons. For other n the array is padded, with
  k = floor(log2 n) + 1.
- heald treats a position past the end as padding: the step is not taken
  and no comparison is made. So floor(log2 n) + 1 is an upper bound.
- The post calls this "a very different interpretation" from Shar's
  method, which starts with one comparison at 2^k and then searches one
  of two overlapping parts. T08c's first draft named Shar's method from
  memory, and that was wrong.
- The post places Knuth's Algorithm U (uniform binary search) and Shar's
  method in *The Art of Computer Programming*, volume 3, section 6.2.1.
  Wikipedia's "Uniform binary search" (read) credits the uniform idea to
  A. K. Chandra, as published by Knuth.

## 2. Bottom-up merging in rounds

- Robert Sedgewick and Kevin Wayne, *Algorithms*, 4th edition, section
  2.2, https://algs4.cs.princeton.edu/22mergesort/. Read. "We start by
  doing a pass of 1-by-1 merges (considering individual items as
  subarrays of size 1), then a pass of 2-by-2 merges", and so on until
  one merge covers the whole array.
- Wikipedia, "Merge sort", section "Bottom-up implementation". Read. A
  run with no neighbor is copied to the next round unchanged.
- Neither page states the number of rounds. The coordinator derived it:
  each round takes m values to ceil(m / 2), so k values need
  ceil(log2 k) rounds for k of at least 1, and none for k = 0. T08c's
  prototype gave that depth for every k from 0 to 129.
