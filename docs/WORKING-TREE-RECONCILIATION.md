# Local drafts: completed reconciliation

Snapshot: December 4, 2026, original checkout `/Users/deanlyoung/Documents/dotcom`.
Its local `main` was at `288a65e`, fourteen commits behind `origin/main` (`7fc6b34`).
The complete original working tree was preserved in local archive commit `d9b7b38`
on branch `archive/local-drafts-20261204`. The original checkout was then fast-forwarded
to current `origin/main`. The old snapshot was not merged into production.
The inventory below remains as a historical record; the dispositions that follow
complete the review rather than leaving these edits pending.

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


## Final dispositions

- **Build script:** retain production `build.js`. Its escaping already includes the
  useful local changes, and its newer full-text RSS and per-document Markdown parser
  would be lost by copying the old file. No old build code was imported.
- **Article sources:** retain production files byte-for-byte, including their prose,
  titles, dates, and recorded scores. Local body deletions, malformed frontmatter,
  title edits, and conflicting score updates were rejected as regressions. No scores
  were inferred from historical reports or invented to make the snapshot mergeable.
- **Review reports:** preserve the old versions in the local archive. Do not publish
  them as fresh reviews or replace the reports already tracked on main.
- **Traffic lab:** retain the newer production page, analytics, multiple lanes, and
  shareable settings. The old untracked page is preserved only in the archive.
- **Preview generation:** replace the active regex-based `summarize.js` with
  `excerpt.js`, a deterministic plain-text excerpt tool. It neither summarizes nor
  paraphrases. Its cleanup and truncation rules are in `EDITORIAL-PROCESS.md` and
  covered by tests. Existing published previews are unchanged. The competing
  `summarize-improved.js` remains archived and is not an active alternative.
- **Editorial-process draft:** replace the contradictory draft (seven criteria,
  mandatory rewrites, score thresholds) with concise instructions linking to the
  current eight-criterion standard and publishing runbook.
- **Marked upgrade:** reviewed and merged Dependabot PR #3 (`ef8935f`), updating
  10.0.0 to 18.4.0. Before merging, every article/project page and all 43 RSS items
  were compared using parsed HTML/XML. Content and links were equivalent; only
  entity/URL escaping changed in three articles and the feed. Focused Node 24
  checks verified footnotes, and ongoing renderer tests now cover notes, lists,
  tables, and code blocks. No raw old content was part of that upgrade.

To inspect an archived file without changing the current checkout:

```sh
git show archive/local-drafts-20261204:summarize-improved.js
git diff 288a65e archive/local-drafts-20261204 -- content/blog/lemons.md
```

The archive is a local recovery reference, not a deployable branch or pending merge.
New improvements must start from current `origin/main`. No unresolved local draft
needs to be blindly reapplied after this reconciliation.
