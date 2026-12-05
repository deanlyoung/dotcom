# Working on deanlyoung.com

Read [the development and publishing runbook](docs/DEVELOPMENT-AND-PUBLISHING.md)
before changing automation, dependencies, or publishing content. That guide describes
the implemented CI/CD procedure. `AUTOMATION-PLAN.md` is historical design material.

- Inspect `git status` and fetch `origin/main` first. Preserve existing local edits.
  Use a separate worktree when the checkout is dirty or behind; do not bulk-stage it.
- Preserve supplied article titles, prose, punctuation, and quotations unless the user
  requests edits. Editorial scores are feedback, not permission to rewrite text.
  Follow `EDITORIAL-STANDARD.md`; never invent independent-review claims.
- Use Node from `.node-version`, `npm ci`, `npm audit --audit-level=high`,
  `npm test`, `npm run review`, and `npm run build`. Preview over localhost with `npm run serve`.
- Review both blog and project output. The build does not maintain `sitemap.xml`;
  update it deliberately when publishing URLs. Keep intentionally unlinked pages unlinked.
- PR validation has read-only credentials. Publishing uses `GITHUB_TOKEN`, never a
  personal token. Do not introduce `pull_request_target` to run contributor code.
- Do not publish unless authorized. When authorized, complete commit/push, Actions,
  and live verification; state clearly if only local work was completed.
- Keep action SHAs and version comments together. Dependabot opens update PRs;
  review and test them rather than auto-merging major parser changes.
- Consult `docs/WORKING-TREE-RECONCILIATION.md` before reusing old local editorial,
  summarizer, or traffic-lab changes. Never merge a snapshot that deletes article bodies.

- Preview generation is deterministic truncation, not summarization. Follow
  `EDITORIAL-PROCESS.md`: omit linked fragments, URLs and non-prose markup, flatten
  readable text, and keep the entire excerpt under 300 characters. `npm run excerpt`
  previews only; writing a summary field requires explicit `--write` and a target.
  Never bulk-regenerate published previews while reconciling old local work.
