// server/src/scu/policyText.js
// The text of a policy on the live scu.edu, as blocks. Unlike convert.js, which
// tidies up the text of web pages, this keeps what a legal text is quoted by: the
// numbering of its lists, its line breaks and the levels of its headings.

import { DomUtils } from 'htmlparser2';
import { headingSlugger } from '../pipeline/headingIds.js';
import { every, escape, isHeading, isTag, textOf, tidy } from './convert.js';

const { getChildren, getAttributeValue: attr } = DomUtils;

const INLINE = { strong: 'strong', b: 'strong', em: 'em', i: 'em' };
const NUMBERING = { 'lower-alpha': 'a', 'upper-alpha': 'A', 'lower-roman': 'i', 'upper-roman': 'I' };
const SKIPPED = ['script', 'style', 'button', 'svg', 'nav', 'hr'];
const MAX_TERM = 150;

const isSkipped = (node) => !['tag', 'text'].includes(node.type) || isTag(node, ...SKIPPED);
const hasText = (html) => /[^\s\u00a0]/.test(html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' '));
const isBlock = (node) =>
  isHeading(node) || isTag(node, 'p', 'div', 'section', 'ul', 'ol', 'li', 'table', 'blockquote');

/** What a list counts with, as in <ol type>; '' for 1, 2, 3. */
function numberingOf(node) {
  const style = (attr(node, 'style') || '').match(/list-style-type:\s*([\w-]+)/)?.[1];
  return NUMBERING[style] || (/^[aAiI]$/.test(attr(node, 'type') || '') ? attr(node, 'type') : '');
}

/**
 * @param {import('domhandler').ChildNode[]} nodes
 * @param {(href: string) => string|null} linkTo - The address to use here for the
 *   one of a link, or null for none. Not asked for links to a heading of the text
 * @returns {[string, Object][]} rich-text-section and definitions blocks, in order
 */
export function readPolicyText(nodes, linkTo) {
  // The page gives its headings ids by itself, from their text (addHeadingIds).
  const slug = headingSlugger();
  const headingIds = new Map();
  const find = (list) => list.flatMap((n) => (isHeading(n) ? [n] : n.children ? find(n.children) : []));
  for (const heading of find(nodes)) {
    const id = slug(textOf(heading));
    if (attr(heading, 'id')) headingIds.set(attr(heading, 'id'), id);
  }

  function address(value) {
    const href = value.trim();
    if (!href.startsWith('#')) return linkTo(href);
    const id = headingIds.get(href.slice(1));
    if (!id) throw new Error(`No heading for the link ${href}`);
    return `#${id}`;
  }

  /** Inline content, with "\n" for each line break. */
  function inline(node) {
    if (isSkipped(node)) return '';
    if (node.type === 'text') return escape(node.data.replace(/[ \t\r\n]+/g, ' '));
    if (isTag(node, 'br')) return '\n';
    if (isTag(node, 'img', 'iframe', 'video')) throw new Error(`There is no place for <${node.name}> here`);
    const html = getChildren(node).map(inline).join('');
    const href = isTag(node, 'a') && attr(node, 'href') ? address(attr(node, 'href')) : null;
    const tag = href ? 'a' : INLINE[node.name];
    if (!tag) return html;
    // Each line gets the tag, with the spaces outside: a link would underline them.
    return html
      .split('\n')
      .map((line) => {
        if (!hasText(line)) return line;
        const [, before, text, after] = line.match(/^([\s\u00a0]*)(.*?)([\s\u00a0]*)$/s);
        const attributes = href ? ` href="${escape(href)}"` : '';
        // The editor has links on the outside, so that opening the text changes nothing.
        const link = tag !== 'a' && text.match(/^(<a [^>]*>)([^<]*)<\/a>$/);
        const marked = link
          ? `${link[1]}<${tag}>${link[2]}</${tag}></a>`
          : `<${tag}${attributes}>${text}</${tag}>`;
        return before + marked + after;
      })
      .join('\n');
  }

  /** Paragraphs, where an empty line starts another one. */
  const paragraphs = (html) =>
    html
      .split(/\n[\s\u00a0]*\n/)
      .map((part) => part.split('\n').map((line) => tidy(line)).filter(hasText).join('<br>'))
      .filter(Boolean)
      .map((part) => `<p>${part}</p>`)
      .join('');

  function list(node) {
    const items = [];
    for (const child of getChildren(node)) {
      if (isSkipped(child) || (child.type === 'text' && !hasText(child.data))) continue;
      const isItem = isTag(child, 'li');
      const parts = isItem ? getChildren(child) : [child];
      const html = onlyText(parts);
      if (!hasText(html)) continue;
      // An item without a number only holds a list: that belongs to the item above it.
      const isWrapper = !isItem || /list-style-type:\s*none/.test(attr(child, 'style') || '');
      if (isWrapper && items.length) items[items.length - 1] += html;
      else if (isWrapper && /^<[ou]l/.test(html)) return html;
      else items.push(html);
    }
    if (!items.length) return '';
    const type = node.name === 'ol' && numberingOf(node);
    const start = node.name === 'ol' && attr(node, 'start');
    const attributes = (type ? ` type="${type}"` : '') + (start ? ` start="${escape(start)}"` : '');
    return `<${node.name}${attributes}>${items.map((item) => `<li>${item}</li>`).join('')}</${node.name}>`;
  }

  function definitions(table) {
    const rows = every(table, (n) => isTag(n, 'tr')).map((row) =>
      getChildren(row).filter((n) => isTag(n, 'td', 'th')),
    );
    if (rows.some(({ length }) => length !== 2)) throw new Error('Only tables with two columns fit here');
    const isHead = ([cell]) => isTag(cell, 'th') && isTag(cell.parent.parent, 'thead');
    const head = rows.find(isHead)?.map(textOf) || [];
    const items = rows
      .filter((row) => !isHead(row))
      .map(([term, definition]) => ({
        term: textOf(term),
        definition: onlyText(getChildren(definition)),
      }));
    if (items.some(({ term }) => term.length > MAX_TERM)) throw new Error('A term is too long');
    return { ...(head[0] && { termLabel: head[0], definitionLabel: head[1] }), items };
  }

  /** The nodes as text, with a table as { table } in its place. */
  function read(children) {
    const parts = [];
    let loose = '';
    const flush = () => {
      if (hasText(loose)) parts.push(paragraphs(loose));
      loose = '';
    };
    for (const node of children) {
      if (isSkipped(node)) {
        if (isTag(node, 'hr')) flush();
        continue;
      }
      const holdsBlocks = isBlock(node) && getChildren(node).some(holdsBlock);
      if (isTag(node, 'div') && !holdsBlocks) {
        // These have no space between them there: lines of one paragraph.
        const html = getChildren(node).map(inline).join('');
        if (html.trim()) loose += (loose ? '\n' : '') + html;
      } else if (isHeading(node)) {
        flush();
        if (textOf(node)) parts.push(`<${node.name}>${escape(textOf(node))}</${node.name}>`);
      } else if (isTag(node, 'ul', 'ol')) {
        flush();
        parts.push(list(node));
      } else if (isTag(node, 'table')) {
        flush();
        parts.push({ table: definitions(node) });
      } else if (isBlock(node) || (node.children && holdsBlock(node))) {
        flush();
        parts.push(...read(getChildren(node)));
      } else loose += inline(node);
    }
    flush();
    return parts.filter(Boolean);
  }
  const holdsBlock = (node) => isBlock(node) || (node.children || []).some(holdsBlock);

  function onlyText(children) {
    const parts = read(children);
    if (parts.some(({ table }) => table)) throw new Error('A table inside of a list or table has no place here');
    return parts.join('');
  }

  const blocks = [];
  for (const part of read(nodes)) {
    const last = blocks.at(-1);
    if (part.table) blocks.push(['definitions', part.table]);
    else if (last?.[0] === 'rich-text-section') last[1].body += part;
    else blocks.push(['rich-text-section', { body: part }]);
  }
  return blocks;
}
