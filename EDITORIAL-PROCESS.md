# Editorial process and blog excerpts

`EDITORIAL-STANDARD.md` defines the eight review criteria, numeric scores, author-copy
preservation, and publication authorization. `docs/DEVELOPMENT-AND-PUBLISHING.md`
defines build, deployment, verification, and recovery. Those are the maintained
instructions; the older local process draft was contradictory and is archived.

## Plain-text previews

The frontmatter `summary` field supplies the blog listing, metadata, and RSS description.
It is an excerpt of opening prose, not an AI summary or paraphrase. Full article text
continues to appear separately in RSS `content:encoded`.

`excerpt.js` proposes previews using these rules, in this order:

1. Parse the article body after YAML frontmatter. Retain eligible prose in document
   order, including an opening blockquote, headings, and list text.
2. Omit linked fragments (both labels and destinations), whether inline Markdown,
   reference links, autolinks, or HTML anchors. Remove bare URLs and email addresses.
3. Omit images/alt text, footnote references and definitions, fenced/indented code
   blocks, tables, raw HTML blocks, and horizontal rules. These don't belong in a
   compact plain-text preview.
4. Strip Markdown emphasis, heading/list/quote markers, and inline-code delimiters;
   retain their readable ordinary text. Strip inline HTML tags. Decode HTML entities
   so the preview shows characters rather than escaped syntax.
5. Collapse whitespace/newlines to single spaces and remove spaces left before
   punctuation. Do not invent replacement wording for omitted material.
6. Keep the entire result strictly below 300 characters (at most 299 UTF-16 code
   units, including an ellipsis). If truncation is needed, prefer a word boundary,
   append `...`, and never split a UTF-16 surrogate pair. A short excerpt gets no
   automatic ellipsis. An article with no eligible prose keeps its existing preview.

Preview a specific article or all articles:

```sh
npm run excerpt -- --post example.md
npm run excerpt -- --batch
```

`--dry-run` is also accepted; preview is always the default. Review the proposed text
before applying it. To write an approved preview:

```sh
npm run excerpt -- --post example.md --write
```

An explicitly authorized batch update uses `--batch --write`. Writing replaces only
the frontmatter `summary` field. The tool checks that article body and all other
metadata retain their values, and tests verify that unrelated bytes remain unchanged.
It does not revise prose, dates, review scores, or publication flags. Invalid input
and contradictory options fail without modifying the article.

Existing published previews were not regenerated during draft reconciliation. Do not
run batch writes as routine setup, CI, dependency maintenance, or cleanup. A manually
approved preview takes precedence over a generated proposal. There is one active
excerpt tool; `summarize.js`, `npm run summarize`, and the alternative local summarizer
are retired.

## Review and publish

Preserve author-supplied prose and record editorial feedback without forcing rewrites
or requiring arbitrary score thresholds. Complete structural review, tests, and both
site builds; inspect the intended diff and preview over localhost. Publish only when
authorized, then verify GitHub Actions, the separate Pages deployment, and live
article/listing/feed output using the operational runbook.
