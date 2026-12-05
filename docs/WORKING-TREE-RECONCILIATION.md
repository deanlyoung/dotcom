# Existing local changes: reconciliation inventory

Snapshot: December 4, 2026, original checkout `/Users/deanlyoung/Documents/dotcom`.
Its local `main` was at `288a65e`, fourteen commits behind `origin/main` (`7fc6b34`).
This is a historical inventory, not an instruction to discard or merge these edits.
Reinspect actual state before acting. CI/dependency maintenance is isolated from them.

| Local work | Observed state | Required reconciliation |
| --- | --- | --- |
| `.github/workflows/build.yml` | Current CI repair from this task | Use the final tested maintenance version, not an earlier partial draft. |
| `build.js` | Escapes summaries in HTML/RSS | Compare with newer `main`, which already has build and full-text RSS changes. Retain only missing fixes; preserve full-text RSS. |
| `summarize.js` | Replaces regex extraction with Markdown tokens | Compare against the newer generator requirements and exercise links, blockquotes, footnotes, quoting, and the 300-character limit. |
| `summarize-improved.js` (untracked) | Alternative summarizer | Compare with `summarize.js`; select one maintained implementation after review rather than shipping competing scripts. |
| `EDITORIAL-PROCESS.md` (untracked) | Older editorial-process instructions | Review against current `EDITORIAL-STANDARD.md` and the operational runbook; resolve contradictions before adoption. |
| `content/blog/lemons.md` | Scores/date changed; article body removed | Restore/preserve author-approved prose before any merge. |
| `content/blog/puntastic.md` | Title/scores changed; body and closing frontmatter delimiter removed | Restore valid metadata and original title/body unless author explicitly approves changes. |
| `content/blog/magical-ai-through-entropy.md` | A review block is prepended ahead of existing metadata | Resolve frontmatter against current `main`; do not prepend a second metadata block. |
| `content/blog/sometimes-im-just-a-jerk.md` | Review metadata changes | Review score provenance, dates, and the full diff; preserve body. |
| `review-output/REVIEW-REPORT.md` and four `*-analysis.md` files | Older generated review results | Keep only if useful and clearly associated with the actual source/reviewer; never treat stale scores as current approval. |
| `traffic-simulation-lab/index.html` (untracked locally) | `main` already tracks a newer lab with analytics, multilane experiments, and URL sharing | Compare with latest tracked file; do not add the old snapshot over the published implementation. |

A safe eventual integration is several focused commits/PRs on fresh `origin/main`, each
with relevant validation. It is not `git add -A` followed by a bulk merge. Content deletion,
rewrites, and score changes need explicit author intent or restoration of the accepted
text. Redundant local work may need no new commit. Do not delete originals while reviewing.
