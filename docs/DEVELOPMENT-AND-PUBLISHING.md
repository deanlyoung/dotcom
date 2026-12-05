# Development, maintenance, and publishing

This is the operational procedure for `deanlyoung/dotcom`, the static site at
https://deanlyoung.com. It supersedes the CI instructions in `AUTOMATION-PLAN.md`.
Editorial policy remains in `EDITORIAL-STANDARD.md`.

## Repository and deployment model

- `content/blog/*.md` is blog source. `build.js` produces article pages,
  `blog/index.html`, and full-text `blog/rss.xml` for posts with `reviewed: true`.
- `content/projects/` is project source. `build-projects.js` validates its manifest
  and produces `projects/index.html` and project detail pages.
- `npm run build` builds both. Use full builds for CI: the former incremental
  dispatcher skipped blog changes when the same push also changed projects.
- Other HTML, assets, `CNAME`, and `sitemap.xml` are maintained directly. The build
  does **not** add sitemap entries. Preserve analytics and intentionally unlinked pages.
- Generated blog/project HTML is tracked in Git. Pages is configured to publish
  the **root of `main`**, using branch-based deployment (`build_type: legacy`).
  Do not switch Pages to “GitHub Actions” without migrating the deployment workflow.
- Node's maintained major is recorded in `.node-version` (currently 24). Both
  validation and publication read this file. Install/select that version locally
  with your preferred Node version manager; confirm `node --version` before checking.

## Start safely

```sh
git status --short
git fetch origin main
git log --oneline HEAD..origin/main
```

If local changes are unrelated or the checkout is behind, create a clean branch:

```sh
git worktree add -b fix/descriptive-name ../dotcom-descriptive-name origin/main
cd ../dotcom-descriptive-name
npm ci
```

Do not reset the original checkout, bulk-stage unrelated changes, or copy its old
build scripts over newer `main`. Stage named files and review the staged diff.
See [the reconciliation inventory](WORKING-TREE-RECONCILIATION.md) for known old edits.

## Local validation

```sh
npm ci
npm audit --audit-level=high
npm test
npm run review
npm run build
actionlint .github/workflows/build.yml
git diff --check
git diff --stat
```

`actionlint` is a separate developer tool, installable with `brew install actionlint`.
It validates workflow syntax and shell scripts; GitHub execution still needs verification.
`npm ci` installs the committed lockfile and fails if it disagrees with `package.json`.
Do not substitute `npm install` in CI. Do not use `npm audit fix --force` blindly.

`npm run review` checks structure and formatting. It is not an LLM editorial review,
publication approval, or proof that prose should be changed. Record all eight numeric
editorial scores according to `EDITORIAL-STANDARD.md`; preserve author copy.

Preview via `npm run serve` at http://127.0.0.1:8000, never `file://`. Check the
changed article/project, listing, and RSS when applicable. Review generated deletions:
a deleted article body or malformed frontmatter must never be disguised as a build fix.

## What GitHub Actions does

`.github/workflows/build.yml` is the maintained workflow:

1. Every PR targeting `main` runs a read-only `build` job. No personal secret is
   needed, including for fork and Dependabot PRs. Checkout does not persist credentials.
2. Relevant pushes to `main`, manual dispatches, and a weekly Monday 15:23 UTC
   schedule run `npm ci`, a high/critical dependency audit, regression tests, structural
   review, and a full blog/project build. Scheduled runs validate only; they do not publish.
3. Successful pushes/manual dispatches on `main` also run `publish` with repository
   contents and Pages write permissions. It checks out the latest `main`, installs
   the lockfile, audits, tests, reviews, and rebuilds it so an older queued run cannot publish an old tree.
4. Publication stages only `blog/` and `projects/`, commits generated changes if
   needed, and pushes without force. It never stages arbitrary repository files.
5. It explicitly requests a branch-based Pages build through `POST /repos/{owner}/{repo}/pages/builds`,
   even when generated output is already current. `GITHUB_TOKEN` commits do not
   automatically trigger Pages. The explicit request also permits rerunning after
   a push succeeded but the Pages request failed.

Workflow concurrency is grouped by ref, with running jobs not canceled. Full builds
cover any pending run replaced by a newer push. Both jobs have ten-minute timeouts.
A contributor push during publication can cause a safe non-fast-forward rejection;
the newer run or a manual rerun rebuilds latest `main`. Never force-push around it.

The publish job requires Actions to be allowed to write repository contents. A future
branch rule that prevents bot pushes requires a deliberate deployment-model change
or a reviewed generated-output PR flow; do not bypass rules with a personal token.

## Publish and verify

When publication is authorized:

1. Work from current `origin/main`; complete the checks above. Review only intended
   source, configuration, and generated changes. Update the sitemap for new public URLs.
2. Commit named files, push a review branch, and review/merge the PR (or use a direct
   push when authorized by the task and repository policy). Never merge old local
   editorial changes just to clean up the working tree.
3. Observe **both** `Build site` and `pages build and deployment`. A successful build
   request means queued, not deployed. Do not claim publication from that response alone.
4. Verify the deployed URL, content, listing, RSS, and assets relevant to the change.
   Compare output to local generation when investigating stale pages; don't assume cache.

Useful commands (run from this repository):

```sh
gh run list --workflow build.yml --limit 5
gh run view RUN_ID --log-failed
gh workflow run build.yml --ref main
gh run list --limit 10
gh api repos/deanlyoung/dotcom/pages --jq '{build_type,source,html_url,status}'
gh api repos/deanlyoung/dotcom/pages/builds/latest
curl --fail --silent --show-error https://deanlyoung.com/blog/rss.xml
```

Static-only pushes do not need the custom build and deploy through the existing Pages
branch workflow. Do not mistake the absence of `Build site` for a failed static deployment.

## Dependency and action maintenance

`.github/dependabot.yml` requests weekly npm and GitHub Actions update PRs. Compatible
npm minor/patch updates are grouped; major updates require individual compatibility
review. Actions are pinned to immutable commit SHAs with release comments; update both.
Dependabot can update those pins. There is no automatic merge configured. Repository vulnerability alerts and Dependabot
security-update PRs were enabled as part of this repair; keep both enabled in GitHub
Settings → Advanced Security (the exact settings label can change).

The scheduled build audits the existing lockfile, so new high/critical advisories fail
even if nobody edits a dependency. Monitor repository Actions failures and Dependabot
PRs/alerts; notification delivery depends on each developer's GitHub subscriptions.
The registry/advisory service must be available for an audit to pass. Do not hide errors
with `|| true` or turn off audits to unblock publication.

For an alert:

```sh
npm ci
npm ls AFFECTED_PACKAGE
npm audit --json
npm update AFFECTED_PACKAGE --package-lock-only --ignore-scripts
npm ci
npm audit --audit-level=high
npm test
npm run review
npm run build
```

Check upstream affected/patched ranges first. Prefer a patch-level lockfile update
within the parent's existing range. Inspect the diff and generated output, test the
reported boundary where practical, and separately review major parser/API migrations.
A clean audit describes known advisories at that moment, not a permanent guarantee.

The December 2026 fix updates the single `gray-matter@4.0.3 → js-yaml` copy from
3.15.0 to 3.15.2 without overrides or direct API changes. The lockfile originally hashed
`65cb70f2e79618c0a2b8522dbb5df205b047b5cf6e2a122bb85f35ac71be2b1e`
(SHA-256). Source baseline: `7fc6b34ecbe3c83f67bb6dc8b746dcc38b8cf61e`.
Untrusted PR frontmatter reaches `gray-matter` through `review.js` and `build.js`;
the affected parser could consume excessive CPU on crafted YAML. The upstream patch
fixes ordered-map lookup complexity and accounts for empty merge sources. Ordinary
frontmatter and site builds must continue working.

Upstream advisories:
- https://github.com/advisories/GHSA-5p4m-2wfm-xmqj (ordered-map CPU consumption)
- https://github.com/advisories/GHSA-2883-xcg3-v3hh (empty merge-source CPU consumption)

## Recovery

| Symptom | Procedure |
| --- | --- |
| Checkout cannot authenticate | Use the built-in token; the retired `GH_TOKEN` secret previously failed checkout. Do not renew a PAT as the default fix. |
| High/critical audit failure | Trace the dependency and patch the lockfile as above. Re-run validation before publishing. |
| Structural review fails | Fix the specific metadata/format issue; preserve prose and score provenance. |
| Generated push rejected | Inspect newer `main` and branch rules. Dispatch the workflow on `main` to rebuild current source. Never force-push. |
| Pages request fails after commit | Inspect permissions and Pages source; rerun on `main`. The request runs even without another generated commit. |
| Pages is stale | Inspect the separate Pages deployment and its commit, compare live output with generated files, then rerun. A green custom build alone is insufficient. |
| Build duration exceeds limit | Diagnose the named step and any suspicious YAML/input before changing timeouts. |

To revert, make a new reviewed revert commit, run all checks, and let the normal build
and Pages procedure republish it. Avoid reverting the parser security patch unless an
equally safe replacement has been tested. Document any change to deployment settings
or permissions here when it happens.


## Repair verification record (December 4, 2026 Pacific)

- Maintenance PR: https://github.com/deanlyoung/dotcom/pull/1, merged as `4d1e97f`.
- PR read-only validation passed: https://github.com/deanlyoung/dotcom/actions/runs/47453185074.
- Main validation and publication passed, including built-in-token push and explicit
  Pages build request: https://github.com/deanlyoung/dotcom/actions/runs/47453249281.
- The bot generated commit `2353cde` from existing main source. It refreshed 37 older
  article HTML files (summary escaping and navigation indentation). It did not import
  the original checkout's body deletions or change article source text.
- Local Node 24 checks passed: `npm ci`, `npm audit --audit-level=high` (zero known
  vulnerabilities), all 43 structural reviews, full blog/project build, `actionlint`,
  and `git diff --check`. Generated blog/project trees matched pre-patch full-build
  output byte-for-byte, separating parser compatibility from stale tracked HTML.
- Bounded direct `gray-matter` checks: ordinary metadata parsed before/after; a
  100,000-entry `!!omap` parsed in about 4.3 seconds before and 110 ms after; a YAML
  document repeatedly merging 10,000 empty mappings parsed before but was rejected
  with `abnormal merge sequence size` after. These are observed local results,
  not portable performance thresholds or committed benchmark tests.
- Patched lockfile SHA-256:
  `a9a053ba77b22449a2663780f1c421c2ebcff4a3f86b2183e4cf597dff42d57c`.
- Pages deployed generated commit `2353cde` successfully:
  https://github.com/deanlyoung/dotcom/actions/runs/47453291017.
- Live byte comparisons passed for RSS, blog index, Lemons, Puntastic, the newest
  article, Projects index, and Multitac project page.
- GitHub marked both js-yaml alerts (#1 and #2) fixed after the merge.
- Dependabot's GitHub Actions updater ran successfully; its older js-yaml update PR
  duplicated the manual security fix. Never merge a redundant update just to clear it.

The live feed matched locally generated RSS (SHA-256
`6d995c2aaf230d5eaab6cfee5ef1fa20b55e0655ee75b345fc28f9b91d3598d2`).
For subsequent changes, rerun the publish-and-verify procedure; this record does not
establish the status of future deployments or advisories.


## Excerpts and completed draft cleanup

Use [the editorial process](../EDITORIAL-PROCESS.md) for plain-text preview rules and
commands. `npm run excerpt` proposes deterministic excerpts; it does not write by
default, run an LLM, paraphrase articles, or regenerate existing previews in CI.
`npm test` checks preview cleanup/truncation, body/metadata preservation, explicit-write
behavior, and Markdown renderer compatibility. CI runs those tests on every PR and
on the maintained push/scheduled/manual validation paths.

[The reconciliation record](WORKING-TREE-RECONCILIATION.md) records every older local
change's disposition and its local archive recovery reference. The original checkout
was updated from production before adapting the excerpt tool. Do not revive the
archived build script, body deletions, score edits, or old traffic lab.
