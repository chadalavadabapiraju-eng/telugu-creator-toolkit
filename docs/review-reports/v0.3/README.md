# v0.3 independent reviews

v0.3 was reviewed before it was merged into `main`. The reports are kept here as received.

| # | Reviewer | Commit | Verdict | What happened next |
|---|---|---|---|---|
| 1 | ChatGPT | `efef4ec` | Ready after correctness fixes. 4 medium, 2 low | All 4 medium fixed in `67d0c5e`, each with a regression test that fails on `efef4ec` |
| 2 | ChatGPT | `67d0c5e` | Ready to merge as a developer toolkit. 1 low | Low (safe-integer totals) fixed in `ce40c79` |
| 3 | ChatGPT | `ce40c79` | Ready to push and merge. No new blocking finding | Merged into `main` as v0.3.0 |

Earlier, a separate Claude review session (a fork of the authoring session, read-only) reviewed `61eeaba` and re-tested
`fee2f33` (0 high, 5 medium, 9 low, then no high or medium left). Its fixes are in `fee2f33` and `efef4ec`. Those
reports stay in the private workspace because they reference private paths.

The reviews say the following, and so does this repository:
- **Not certified:** none of this is a production-readiness, legal or rendered-media certification.
- **Day 2 parity was checked privately:** it compared the private Day 2 plan (2532 frames, caption timings) on the
  maintainer's machine, and cannot be reproduced from this repository.
- **Documented, not enforced in code:** two template limitations, a watermark region that nothing keeps clear and
  text readability that depends on an estimate. See the README's Known limitations.
