# R151 — start-up, one wave fewer (S6), and what S5 measured

Daniel, 8 Dec 2026: "proceed".

## S6 — the factor check goes out with the gate calls
`enterApp()` asked `listFactors()` and waited for it before asking `my_role()` and `session_ok()` (R134 had already
paired those two). The three now go out together; every decision below them reads them in the same order, so
no branch changes (r86_mfa, 124 checks, unchanged). A session sent to the challenge screen has only asked the
two ungated questions early, and `showApp` asks `my_role()` again after the code. One network round trip off
every load of the back office.

## S5 — measured, not built
Mock book scaled to 1,500 clients / 2,100 cases (live: 1,164 / 2,021), phone 390×844, CPU 4×, real mode.
- Data health: 18,664 elements, ~770 ms of main-thread work to open.
- Prototype that leaves closed lists unbuilt (`<template>` until opened): 7,941 elements (−57%), same ~750 ms.
  The time is the checks' own arithmetic and string building, not the DOM. Not shipped: 20 suites read the
  closed lists and nothing a person would feel improves.
- The duplicates table has no row cap (every other list stops at 200). Harmless live (one pair today); noted.

## Tests
`tests/r151_startup.js` (8): the three first calls start within 20 ms of each other for an owner and an adviser,
nothing else is read until all three answer, the app comes up. Fails on R150 (starts 82 / 122 / 122 ms).
Green: smoke 150, r81_platform, r86_mfa, r90_carve, r97_edge, r134_startup, r143_fix_first, r150, r151.
Tags → r151.
