#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const { isDeepStrictEqual } = require('node:util');
const { Marked } = require('marked');
const markedFootnote = require('marked-footnote');
const { decodeHTML } = require('entities');

const ROOT = __dirname;
const CONTENT_DIR = path.join(ROOT, 'content', 'blog');
const MAX_SUMMARY_LENGTH = 299;
const ELLIPSIS = '...';

// Preview is the default. Writing requires an explicit target and --write.
function parseArgs(argv) {
  const args = { batch: false, postFile: null, dryRun: true };
  let previewRequested = false;
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--batch') args.batch = true;
    else if (arg === '--dry-run') previewRequested = true;
    else if (arg === '--write') args.dryRun = false;
    else if (arg === '--post' && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      args.postFile = argv[++i];
      if (path.basename(args.postFile) !== args.postFile || !args.postFile.endsWith('.md')) {
        throw new Error('--post requires a Markdown filename inside content/blog');
      }
    } else throw new Error(`Unknown or incomplete option: ${arg}`);
  }
  if (args.batch && args.postFile) throw new Error('Choose --batch or --post');
  if (!args.dryRun && previewRequested) throw new Error('Choose --write or --dry-run');
  if (!args.dryRun && !args.batch && !args.postFile) {
    throw new Error('--write requires --post FILE.md or --batch');
  }
  return args;
}

// Read ordinary prose in order; omit linked fragments and non-prose blocks.
function extractProse(tokens) {
  let skipHTMLContent = false;
  return tokens.map(token => {
    if (token.type === 'html') {
      skipHTMLContent = Boolean(token.inLink || token.inRawBlock);
      return '';
    }
    if (skipHTMLContent) return '';
    if (token.type === 'link' || token.type === 'image') return ' ';
    if (token.type === 'list') {
      return token.items.map(item => extractProse(item.tokens)).join(' ');
    }
    if (['paragraph', 'heading', 'blockquote'].includes(token.type)) {
      return extractProse(token.tokens) + ' ';
    }
    if (['em', 'strong', 'del', 'text'].includes(token.type) && token.tokens) {
      return extractProse(token.tokens);
    }
    if (token.type === 'text') return token.raw;
    if (token.type === 'escape' || token.type === 'codespan') return token.text;
    if (token.type === 'space' || token.type === 'br') return ' ';
    return '';
  }).join('');
}

function excerptFromBody(body) {
  // The footnote extension tracks references within each document.
  const markdown = new Marked(markedFootnote());
  const text = decodeHTML(extractProse(markdown.lexer(body)))
    .replace(/(?:https?:\/\/|ftp:\/\/|mailto:|www\.)[^\s]+/gi, '')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:!?])/g, '$1')
    .trim();
  if (text.length <= MAX_SUMMARY_LENGTH) return text;

  const limit = MAX_SUMMARY_LENGTH - ELLIPSIS.length;
  const wordBoundary = text.lastIndexOf(' ', limit);
  const prefix = text.slice(0, wordBoundary > 0 ? wordBoundary : limit);
  return prefix.replace(/[\uD800-\uDBFF]$|\.+$/g, '') + ELLIPSIS;
}

// Replace only the summary field; preserve body bytes and all other metadata.
function replaceSummary(raw, summary) {
  const parsed = matter(raw);
  const match = raw.match(/^(\uFEFF?---[ \t]*\r?\n)([\s\S]*?)(\r?\n---[ \t]*(?:\r?\n|$))/);
  if (!match) throw new Error('Expected delimited YAML frontmatter');
  const eol = match[1].endsWith('\r\n') ? '\r\n' : '\n';
  const lines = match[2].split(eol);
  const start = lines.findIndex(line => /^summary[ \t]*:/.test(line));
  const replacement = `summary: ${JSON.stringify(summary)}`;
  if (start < 0) {
    if (Object.hasOwn(parsed.data, 'summary')) throw new Error('Unsupported summary key format');
    lines.push(replacement);
  } else {
    let end = start + 1;
    while (end < lines.length && (/^[ \t]/.test(lines[end]) || !lines[end].trim())) end++;
    // Preserve blank separation following a multiline summary.
    while (end > start + 1 && !lines[end - 1].trim()) end--;
    lines.splice(start, end - start, replacement);
  }
  const updated = match[1] + lines.join(eol) + match[3] + raw.slice(match[0].length);
  const next = matter(updated);
  const { summary: oldSummary, ...before } = parsed.data;
  const { summary: newSummary, ...after } = next.data;
  if (newSummary !== summary || !isDeepStrictEqual(before, after) || next.content !== parsed.content) {
    throw new Error('Summary update would change other metadata or article content');
  }
  return updated;
}

function main(argv = process.argv) {
  const args = parseArgs(argv);
  const targetFiles = args.postFile ? [args.postFile]
    : fs.readdirSync(CONTENT_DIR).filter(name => name.endsWith('.md')).sort();
  let updated = 0;
  for (const filename of targetFiles) {
    try {
      const filepath = path.join(CONTENT_DIR, filename);
      const raw = fs.readFileSync(filepath, 'utf8');
      const { data, content } = matter(raw);
      if (!data.title || !data.date || !data.slug) {
        throw new Error('Expected frontmatter with title, date, and slug');
      }
      const summary = excerptFromBody(content);
      if (!summary || summary === data.summary) continue;
      console.log(`${filename}\n  Old: ${data.summary || '(empty)'}\n  New: ${summary}`);
      if (!args.dryRun) fs.writeFileSync(filepath, replaceSummary(raw, summary));
      updated++;
    } catch (error) {
      console.error(`${filename}: ${error.message}`);
      process.exitCode = 1;
    }
  }
  console.log(args.dryRun
    ? `Preview: ${updated} proposed excerpt change(s). No files modified. Use --post FILE.md --write or --batch --write to apply.`
    : `Updated ${updated} summary field(s).`);
}

if (require.main === module) {
  try { main(); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { excerptFromBody, replaceSummary };
