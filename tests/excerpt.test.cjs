const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { excerptFromBody, replaceSummary } = require('../excerpt');

const original = '---\ntitle: "Keep this title!"\ndate: 2012-10-20\nsummary: >-\n  Old preview\nslug: example\n# Keep this comment\neditorial_review:\n  reviewed: true\n  personally_specific_score: 15\n---\n\n> Opening **words**, with a [visible link](https://example.com).\n\nOriginal body and punctuation!\n';

test('extracts opening text without paraphrasing; omits linked fragments', () => {
  assert.equal(excerptFromBody('> Opening **words**, with a [visible link](https://example.com).\n\nNext paragraph.'),
    'Opening words, with a. Next paragraph.');
  assert.equal(excerptFromBody('Short text.'), 'Short text.');
});

test('omits markup and footnote definitions while retaining referenced prose', () => {
  assert.equal(excerptFromBody('Text[^note] and `code`.\n\n[^note]: Note at the end.\n\n![image](image.png)'), 'Text and code.');
});

test('truncates at a word boundary with the entire result below 300 characters', () => {
  const text = 'Opening words. ' + 'Longer text here. '.repeat(40);
  const excerpt = excerptFromBody(text);
  assert(excerpt.length < 300);
  assert(excerpt.endsWith('...'));
  assert(text.startsWith(excerpt.slice(0, -3)));
  const emoji = excerptFromBody('🦊'.repeat(200));
  assert(emoji.length < 300);
  assert(!/[\uD800-\uDBFF]\.\.\.$/.test(emoji));
});

test('applying a preview preserves every byte outside the summary field', () => {
  const replacement = 'A "quoted" excerpt.';
  assert.equal(replaceSummary(original, replacement),
    original.replace('summary: >-\n  Old preview', 'summary: "A \\"quoted\\" excerpt."'));
  assert.equal(replaceSummary(original.replaceAll('\n', '\r\n'), replacement),
    replaceSummary(original, replacement).replaceAll('\n', '\r\n'));
});

test('CLI defaults to preview; explicit writes and failures preserve article content', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dotcom-excerpt-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.copyFileSync(path.join(__dirname, '../excerpt.js'), path.join(dir, 'excerpt.js'));
  fs.symlinkSync(path.join(__dirname, '../node_modules'), path.join(dir, 'node_modules'), 'dir');
  fs.mkdirSync(path.join(dir, 'content/blog'), { recursive: true });
  const file = path.join(dir, 'content/blog/example.md');
  fs.writeFileSync(file, original);
  const run = (...args) => spawnSync(process.execPath, [path.join(dir, 'excerpt.js'), ...args], { encoding: 'utf8' });
  assert.equal(run('--post', 'example.md').status, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), original);
  assert.equal(run('--write').status, 1);
  assert.equal(run('--post', '../example.md', '--write').status, 1);
  assert.equal(run('--post', 'example.md', '--dry-run', '--write').status, 1);
  assert.equal(fs.readFileSync(file, 'utf8'), original);
  assert.equal(run('--post', 'example.md', '--write').status, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), replaceSummary(original,
    'Opening words, with a. Original body and punctuation!'));
});

test('renderer retains footnotes, nested lists, tables and fenced code after dependency upgrades', () => {
  const { Marked } = require('marked');
  const footnotes = require('marked-footnote');
  const source = 'Text[^note].\n\n[^note]: A **note**.\n\n- Parent\n  - Child\n\n```js\nconst x = 1;\n```\n\n|A|B|\n|-|-|\n|1|2|';
  for (let i = 0; i < 2; i++) {
    const html = new Marked(footnotes()).parse(source);
    assert.match(html, /href="#footnote-note"/);
    assert.match(html, /A <strong>note<\/strong>/);
    assert.match(html, /<table>/);
    assert.match(html, /language-js/);
    assert.match(html, /<li>Child<\/li>/);
    assert.doesNotMatch(html, /\[object Object\]/);
  }
});


test('omits Markdown links, HTML anchors, URLs, emails and non-prose blocks', () => {
  const body = 'Opening. [Inline](https://example.com) [Reference][ref] <a href="/path">HTML link</a> ' +
    'https://example.com ftp://example.com mailto:test@example.com test@example.com ' +
    '![Alt](image.png) End.\n\n[ref]: https://example.com\n\n' +
    '```js\nsecret code\n```\n\n|Header|Other|\n|-|-|\n|Cell|Cell|\n\n' +
    '<div>Raw block</div>\n\nRemaining prose.';
  assert.equal(excerptFromBody(body), 'Opening. End. Remaining prose.');
});

test('decodes HTML entities and flattens headings, emphasis and whitespace', () => {
  assert.equal(excerptFromBody('# A &amp; B\n\n> &quot;Quoted&quot; **text**.\n\n- First\n- Second'),
    'A & B "Quoted" text. First Second');
});
