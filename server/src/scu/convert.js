// server/src/scu/convert.js
// Turns a page of the live scu.edu into the blocks of a page here. It knows the
// patterns that the section pages and stories there are built from; whatever it
// doesn't know becomes text and images, in order, so that nothing gets lost.

import { parseDocument, DomUtils } from 'htmlparser2';
import { shiftHeadings } from '../content.js';
import { fitsList, isLayoutTable, isTable, listClass, tableError, toTable } from '../tables.js';

const { findOne, findAll, getChildren, getAttributeValue: attr, textContent } = DomUtils;

const INLINE = { strong: 'strong', b: 'strong', em: 'em', i: 'em', a: 'a' };
const MAX_CARDS = 12;
const MAX_CAPTION = 250;
const MAX_SUBHEAD = 250;
const MAX_BAND_BUTTONS = 3;
const MAX_LIST_COLUMNS = 3;
const MAX_ICON = 64; // pixels
const MAX_BESIDE = 400; // pixels: photos in one paragraph up to this wide are next to each other
const MAX_LINKED_TITLE = 100;
const SLIDE_NAME = /^\s*([^:]{1,80}?)\s*:/;
const MAX_ROWS = 6; // of a split display
/** Stands between the blocks where the full width starts, below the sidebar. */
export const FULL_WIDTH = 'full-width-line';
const MAX_STATS = 12;
const MAX_STAT = { number: 12, label: 120 };

/** What the live site's background colors are called here */
const BACKGROUNDS = {
  'bg-agave-dark': 'accent',
  'bg-slate-dark': 'dark',
  'bg-primary': 'brand',
  'bg-light': 'light',
};

/** The same for bands, which have more light colors */
const BAND_BACKGROUNDS = {
  ...BACKGROUNDS,
  'bg-slate-light-20': 'light',
  'bg-fog-light': 'fog-light',
  'bg-adobe-light': 'adobe-light',
};

/** Longer than this, text that looks like a heading is a paragraph; so are whole sentences. */
const MAX_HEADING = 160;
const MAX_NAME = 80;
const MAX_SENTENCE = 70;
const isParagraph = (text) => text.length > (/[^.]\.$/.test(text) ? MAX_SENTENCE : MAX_HEADING);

/** The headline of a photo with only a "Make a Gift" button on it, which has none there */
const GIFT_HEADLINE = 'Support Santa Clara Students';
/** The styles of accordions, by their class there ("White Card" and "Light Beige Card"); lines have none here */
const ACCORDION_STYLES = { 'card-1': 'tinted', 'card-2': 'white' };
/** The blocks that an item of an accordion can have among its text (its schema) */
const IN_ACCORDION = ['image', 'photo-grid', 'data-table', 'video', 'buttons'];
const GIFT_BUTTON = /^(make|give)\b.*\bgift|^give now/i;

/** What the pictures above big numbers show, by the end of their file name */
const NUMBER_ICONS = {
  'px.png': 'gift',
  'px-1.png': 'education',
  'px-2.png': 'education',
  'px-3.png': 'money',
  'px-4.png': 'handshake',
  'px-5.png': 'heart',
  'px-6.png': 'person',
};

/** Longer than this, a <div> is a paragraph, and not a line of one, such as of an address. */
const MAX_LINE = 80;
/** The longest question that can be a heading, as in an interview */
const MAX_QUESTION = 200;
const LINE_BREAK = parseDocument('<br>').children[0];

/** "< BACK" at the end of a profile: the breadcrumbs do that here */
const BACK_LINK = /^(<[^>]*>)*&lt;\s*(<[^>]*>)*back(<[^>]*>)*$/i;
/** The address of a square photo: T4 puts the size in its name, "ann-250x250.jpg" */
const SQUARE = /-(\d+)x\1\.\w+$/;
/** Whether a photo is upright, such as the cover of a book, by the size in its name. */
const isUpright = (src) => {
  const [, width, height] = src.match(/-(\d+)x(\d+)\.\w+$/) || [];
  return height > width * 1.2;
};
/** A bullet that was typed in front of a line */
const BULLET = /^•\s*/;

const EVENTS = 'https://events.scu.edu';
/** The link below events, by the section that they are on. A page doesn't say which calendar its events are from. */
const CALENDARS = [
  ['/cas/', { linkLabel: 'All Arts and Sciences events', linkUrl: `${EVENTS}/arts-and-sciences/month/` }],
  ['/', { linkLabel: 'All events', linkUrl: `${EVENTS}/` }],
];
/** The widgets that show cards there. All others are lists, but only LiveWhale knows which are which. */
const CARD_WIDGETS = ['612', '616', '623'];

/** The platforms that a section banner has links for, by the host of their address */
const PLATFORM_HOSTS = {
  'facebook.com': 'facebook',
  'twitter.com': 'x',
  'x.com': 'x',
  'linkedin.com': 'linkedin',
  'youtube.com': 'youtube',
  'instagram.com': 'instagram',
  'tiktok.com': 'tiktok',
};
/** With more text than this below its title, a banner is the opening of a page instead. */
const MAX_BANNER_TEXT = 200;

/** The names of social media, by their class in a "social-grid" */
const SOCIAL = {
  facebook: 'Facebook',
  twitter: 'X (formerly Twitter)',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  flickr: 'Flickr',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  vimeo: 'Vimeo',
};

const GENERIC_LINK = /^(read|learn|see)?\s*more$/i;

const FORM_HOST = /(^|\.)qualtrics\.com$/;

/** Links that have no address on the live site, by their text, and where they were meant to go */
const MISSING_LINKS = { 'Upcoming Events': 'https://events.scu.edu/' };

// For the other readers of live pages too (policies.js)
export const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const tidy = (text) => text.replace(/\s+/g, ' ').trim();
const rawText = (node) => {
  if (Array.isArray(node)) return node.map(rawText).join('');
  if (node.type === 'text') return node.data;
  return isTag(node, 'br') ? ' ' : getChildren(node).map(rawText).join('');
};
/** The text of a node, or several, on one line, with a space for each line break. */
export const textOf = (node) => tidy(rawText(node));
export const hasClass = (node, name) => (attr(node, 'class') || '').split(/\s+/).includes(name);
export const isTag = (node, ...names) => node.type === 'tag' && names.includes(node.name);
export const isHeading = (node) => node.type === 'tag' && /^h[1-6]$/.test(node.name);
const isBlock = (node) => isTag(node, 'p', 'div', 'ul', 'ol') || isHeading(node);
export const first = (node, test) => findOne(test, getChildren(node), true);
/** Whether something is inside of a node, or the node itself. */
const isIn = (node, outer) => {
  for (let n = node; n; n = n.parent) if (n === outer) return true;
  return false;
};
/** All the text nodes inside a node; findAll only finds tags. */
const textNodes = (node) =>
  getChildren(node).flatMap((n) => (n.type === 'text' ? [n] : textNodes(n)));
export const every = (node, test) => findAll(test, getChildren(node));

const textNode = (text) => parseDocument(escape(text)).children[0];

/** Things visitors don't see, or that only work with the live site's scripts. */
const isHidden = (node) =>
  ['script', 'style', 'comment', 'directive'].includes(node.type) ||
  isTag(node, 'button', 'hr', 'iframe', 'nav', 'video') ||
  (node.type === 'tag' &&
    ((hasClass(node, 'd-none') && !/display:\s*block\s*!important/.test(attr(node, 'style') || '')) ||
      hasClass(node, 'sr-only') ||
      hasClass(node, 'modal') ||
      /display:\s*none/.test(attr(node, 'style') || '') ||
      ['debug', 'altCaption', 'fulltextID', 'transbox'].includes(attr(node, 'id'))));

/** The text of a node without what visitors don't see. */
const visibleText = (node) => {
  if (isHidden(node)) return '';
  return node.type === 'text' ? node.data : getChildren(node).map(visibleText).join('');
};

/** Whether something is the caption of the photo in the same box: some have a gray line instead of a figcaption. */
const isCaption = (node) => isTag(node, 'figcaption') || (isTag(node, 'div') && hasClass(node, 'text-muted'));

/** The side of a photo that text runs around, by its own box or one that holds nothing else, or null. */
function floatOf(img) {
  const holdsMore = (n) =>
    every(n, (child) => isTag(child, 'img')).length > 1 ||
    visibleText({ ...n, children: getChildren(n).filter((child) => !isCaption(child)) }).trim();
  for (let n = img; n?.type === 'tag' && (n === img || !holdsMore(n)); n = n.parent) {
    const names = (attr(n, 'class') || '').match(/(?:^|\s)(?:pull|float(?:-(?:sm|md|lg|xl))?)-(left|right)(?=\s|$)/);
    const side = names?.[1] || (attr(n, 'style') || '').match(/(?:^|[;\s])float:\s*(left|right)/i)?.[1];
    if (side) return side.toLowerCase();
    if (isBesideText(n)) return 'left';
  }
  return null;
}

/** The caption in a box that has nothing else than that and one photo, or null. */
function captionIn(box) {
  if (!isTag(box, 'div') || every(box, (n) => isTag(n, 'img')).length !== 1) return null;
  const captions = every(box, isCaption).filter((n) => visibleText(n).trim());
  const isOnly = captions.length === 1 && visibleText(box).trim() === visibleText(captions[0]).trim();
  return isOnly && !first(box, (n) => isTag(n, 'figure') || (isTag(n, 'a') && !!first(n, (x) => isTag(x, 'img')))) ? captions[0] : null;
}

/** Whether something is in a narrow column of its own, with text in the only other one after it. */
function isBesideText(cell) {
  const [, size] = (attr(cell, 'class') || '').match(/(?:^|\s)col-\w+-([2-4])(?=\s|$)/) || [];
  if (!size || !hasClass(cell.parent, 'row')) return false;
  const cells = getChildren(cell.parent).filter((n) => n.type === 'tag');
  const [, text] = cells;
  return cells.length === 2 && cells[0] === cell && !!visibleText(text).trim() && !first(text, (n) => isTag(n, 'img'));
}

/** Whether something is in one of the bands that a page is made of. */
const inBand = (node) => {
  for (let n = node.parent; n; n = n.parent) if (hasClass(n, 'block') && !hasClass(n, 'jumbotron')) return true;
  return false;
};

/** The title of a band further down, which some pages have as an h1 without having another. */
const isBandTitle = (h1) => {
  if (!hasClass(h1, 'block-title')) return false;
  for (let n = h1.parent; n; n = n.parent) {
    if (hasClass(n, 'jumbotron')) return false;
    if (hasClass(n, 'block')) return true;
  }
  return false;
};

/**
 * The page without the surplus </div> tags that some of its content has, which would
 * end its main part early, and lose what comes after.
 */
function closeInMain(html) {
  const start = html.search(/<main[\s>]/);
  const end = html.indexOf('</main>', start);
  if (start < 0 || end < 0) return html;
  let open = 0;
  const main = html.slice(start, end).replace(
    /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>|<div\b|<\/div\s*>/gi,
    (tag) => {
      if (/^<div/i.test(tag)) open++;
      else if (/^<\/div/i.test(tag)) {
        if (!open) return '';
        open--;
      }
      return tag;
    },
  );
  return html.slice(0, start) + main + html.slice(end);
}

/**
 * Puts the items of numbered grids where visitors see them. The live site moves them there
 * by script, so an item can come after the heading of another grid in its HTML.
 */
function gatherGrids(main) {
  const items = every(main, (n) => hasClass(n, 'grid-item'));
  for (const item of items) {
    const name = attr(item, 'class').match(/(?:^|\s)(grid-\d+)(?=\s|$)/)?.[1];
    const grids = name ? every(main, (n) => hasClass(n, `grid-group-${name}`)) : [];
    if (grids.length === 1) DomUtils.appendChild(grids[0], item);
  }
}

/**
 * The banner above the main part of a page with the name of its section, such as
 * "Academic Advising", or null.
 */
function findSectionBanner(doc, main) {
  const box = first(
    doc,
    (n) => /^jt-\d+$/.test(attr(n, 'id') || '') && hasClass(n, 'jumbotron') && hasClass(n, 'block') && !isIn(n, main),
  );
  const title = box && sectionTitle(box);
  if (!title || textOf(title).length > MAX_NAME) return null;
  const length = every(box, (n) => isTag(n, 'p')).map(textOf).join(' ').length;
  return length <= MAX_BANNER_TEXT && !first(box, (n) => hasClass(n, 'btn')) ? box : null;
}

/** The banner of a department or program, with the menu of all others. */
const findDepartmentBanner = (doc) =>
  first(doc, (n) => hasClass(n, 'subheader') && !!first(n, (s) => attr(s, 'id') === 'departments'));

/** Its name, below "Department of" */
const departmentTitle = (box) => every(box, (n) => hasClass(n, 'h2') && !!textOf(n)).at(-1);

/** The title of a section banner, which isn't always the heading that is meant for it. */
const sectionTitle = (box) =>
  first(box, (n) => (isTag(n, 'h1') || hasClass(n, 'h1') || hasClass(n, 'block-title')) && !!textOf(n));

/** Buttons that say nothing without what is around them */
const GENERIC_BUTTON = /^(more information|more info|(read|learn|see)?\s*more)$/i;

/** Rewrites what needs the live site's scripts, or is odd HTML, so that it reads like the rest. */
function normalize(main) {
  // A button inside of a link is the link.
  for (const button of every(main, (n) => isTag(n, 'button') && isTag(n.parent, 'a'))) {
    button.parent.attribs.class = `${attr(button.parent, 'class') || ''} ${attr(button, 'class') || ''}`;
    replaceWith(button, getChildren(button));
  }
  // Bold text that a style makes regular again isn't bold.
  for (const bold of every(main, (n) => isTag(n, 'strong', 'b'))) {
    const inner = getChildren(bold).filter((n) => n.type === 'tag' || textContent(n).trim());
    if (inner.length === 1 && /font-weight:\s*(400|normal)/.test(attr(inner[0], 'style') || '')) replaceWith(bold, getChildren(bold));
  }
  // What a question opens in a dialog goes below the question. See addCard for other dialogs.
  for (const button of every(main, (n) => isTag(n, 'button') && attr(n, 'data-toggle') === 'modal')) {
    const id = (attr(button, 'data-target') || '').slice(1);
    const dialog = id && first(main, (n) => attr(n, 'id') === id && hasClass(n, 'modal'));
    const text = dialog && first(dialog, (n) => hasClass(n, 'modal-body'));
    if (!text || GENERIC_BUTTON.test(textOf(button))) continue;
    const answer = parseDocument('<div class="dialog-text"><p><strong></strong></p></div>').children[0];
    const question = answer.children[0].children[0];
    [...getChildren(button)].forEach((n) => DomUtils.appendChild(question, n));
    [...getChildren(text)].forEach((n) => DomUtils.appendChild(answer, n));
    replaceWith(isTag(button.parent, 'p') ? button.parent : button, [answer]);
    DomUtils.removeElement(dialog);
  }
  // A numbered list that begins with an item for only the list inside of it goes on with the one before.
  for (const list of every(main, (n) => isTag(n, 'ol'))) {
    const above = DomUtils.prevElementSibling(list);
    const item = first(list, (n) => isTag(n, 'li'));
    if (!above || above.name !== list.name || !item) continue;
    const own = getChildren(item).filter((n) => !isTag(n, 'ul', 'ol'));
    if (tidy(textContent(own)) || own.length === getChildren(item).length) continue;
    [...getChildren(list)].forEach((n) => DomUtils.appendChild(above, n));
    DomUtils.removeElement(list);
  }
}

function replaceWith(node, others) {
  [...others].forEach((other) => DomUtils.prepend(node, other));
  DomUtils.removeElement(node);
}

/** Whether a page is about one person, or is a story, so that it becomes a record. */
export const isRecord = (html) =>
  /full-profile|id="storyBody"/.test(html) || html.match(/class="faculty contact/g)?.length === 1;

/**
 * @param {string} html - A page of the live site
 * @param {string} url  - Its address
 * @param {(url: string) => string} linkTo - The address to use here for a link
 *   on the live site
 * @param {{ asRecord?: boolean, withPeople?: boolean }} [options] - asRecord: leaves
 *   the photo, author and date of a story, or the photo and job of a profile, out of the
 *   blocks, for a record that has fields for them. withPeople: staff with contact
 *   details become a block `people`, whose items ({ name, jobTitle, phone, email, url,
 *   photo }) the caller saves as people, instead of cards. So does a list of profiles, whose
 *   items ({ name, path }) have pages of their own
 * @returns {{ title: string, banner: Object|null, split: Object|null, blocks: [string, Object][],
 *   nav: Object, breadcrumbs: boolean, department: Object|null, story: Object|null }} The title, the photo
 *   behind it as { photo, caption?, focus?, isFrame? }, the blocks as [type, fields] with
 *   each image as `photo: { url, alt }` and the row's background third if it has one, and what is in the column beside them.
 *   `split`: the text, links and videoUrl of a headline that has them beside its photo.
 *   `department`: see readDepartment. `story`: { photo?, photoPosition?, caption?, author, date, summary, subhead }.
 *   `profile`: { photo?, jobTitle?, email?, phonebookId?, links? } for the page of one person. `section`: the fields of the
 *   section banner above the page, with its photo as `photo` and links to places on the page
 *   as { toHeading: text }, or null
 */
export function convertPage(html, url, linkTo, { asRecord = false, withPeople = false } = {}) {
  const doc = parseDocument(closeInMain(html));
  const main = first(doc, (n) => isTag(n, 'main'));
  if (main) {
    gatherGrids(main);
    normalize(main);
  }
  // On the site of a department it is in the main content.
  const departmentBox = findDepartmentBanner(doc);
  const sectionBox = departmentBox ? null : findSectionBanner(doc, main);
  const isHeadlineTag = (n) => isTag(n, 'h1') && !isBandTitle(n);
  const hasBreadcrumbs = !!first(doc, (n) => isTag(n, 'nav') && /^breadcrumb$/i.test(attr(n, 'aria-label') || ''));
  const h1 = first(doc, (n) => isHeadlineTag(n) && !(sectionBox && isIn(n, sectionBox))) || first(doc, isHeadlineTag);
  // The main page of a department has the name in its banner. A headline in one of its
  // bands, such as "English: From Page to Digital Age", is a heading of its content.
  const isListed = (box) => !!first(box, (n) => isTag(n, 'option') && attr(n, 'value') === new URL(url).pathname);
  const isMain = departmentBox && !hasBreadcrumbs && isListed(departmentBox);
  const name = isMain && h1 && inBand(h1) && departmentTitle(departmentBox);
  const headline = name ? null : h1;
  // Below a photo with the headline, some pages have it again for screen readers.
  const isHeadline = (n) => n === headline || (isTag(n, 'h1') && !!headline && textOf(n) === textOf(headline));
  const column = sideColumn(doc);
  // That headline and its text beside a photo or video
  const split =
    headline && first(doc, (n) => hasClass(n, 'sdj') && !!first(n, (h) => h === headline));
  // A headline on a video, with its text and button
  const banner = headline && first(doc, (n) => hasClass(n, 'jumbotron-video') && n !== split && !!first(n, (h) => h === headline));
  const href = (value = '') => {
    const address = leavingTo(doc, value.trim().replace(/['"]+$/, '').replace(/^mailto:\s+/i, 'mailto:'));
    if (!address || /^javascript:/i.test(address)) return null;
    try {
      return linkTo(new URL(address, url).href);
    } catch {
      return null; // "http://" and the like
    }
  };

  let profile = null; // for the page of one person

  // --- Rich text -----------------------------------------------------------

  /** Inline content, as the lines that its line breaks split it into. */
  function inline(nodes) {
    const lines = [''];
    for (const node of nodes) {
      if (node.type === 'text') lines[lines.length - 1] += escape(node.data.replace(/\s+/g, ' '));
      else if (isTag(node, 'br')) lines.push('');
      else if (node.type === 'tag' && !isHidden(node) && !isTag(node, 'img')) {
        const [head, ...rest] = inline(getChildren(node)).map((line) => wrap(node, line));
        lines[lines.length - 1] += head;
        lines.push(...rest);
      }
    }
    return lines;
  }

  function wrap(node, line) {
    const tag = INLINE[node.name];
    if (!tag || !line.trim()) return line;
    const link = tag === 'a' && attr(node, 'href') ? href(attr(node, 'href')) : null;
    if (tag === 'a' && !link) return line;
    // Spaces go outside, or the underline of a link includes them.
    const [, before, text, after] = line.match(/^(\s*)(.*?)(\s*)$/s);
    // "<em><i>" there is the same tag twice.
    const inner = text.replaceAll(`<${tag}>`, '').replaceAll(`</${tag}>`, '');
    return `${before}<${tag}${link ? ` href="${escape(link)}"` : ''}>${link ? text : inner}</${tag}>${after}`;
  }

  /** Paragraphs that keep their line breaks; a blank line starts a new one. */
  function paragraphs(nodes, open = '<p>') {
    let html = '';
    let lines = [];
    const flush = () => {
      if (lines.length) html += `${open}${lines.join('<br>')}</p>`;
      lines = [];
    };
    for (const line of inline(nodes).map((text) => tidy(text))) {
      if (BACK_LINK.test(line)) continue;
      const isBullet = BULLET.test(line);
      if (isBullet || !line.replace(/<[^>]*>/g, '').trim()) flush();
      else lines.push(line);
      if (isBullet) html += `<ul><li><p>${line.replace(BULLET, '')}</p></li></ul>`;
    }
    flush();
    return html.replaceAll('</ul><ul>', '');
  }

  /** The paragraphs of a list item. A heading in it becomes bold, because lists have none. */
  function itemText(nodes) {
    if (!nodes.some((n) => isHeading(n) && textOf(n))) {
      return paragraphs(nodes.flatMap((n) => (isTag(n, 'p') ? getChildren(n) : [n])));
    }
    let html = '';
    let loose = [];
    const flush = () => {
      html += paragraphs(loose);
      loose = [];
    };
    for (const node of nodes) {
      if (!isHeading(node) && !isTag(node, 'p')) loose.push(node);
      else {
        flush();
        const text = paragraphs(getChildren(node));
        html += isHeading(node) ? text.replace(/<\/?strong>/g, '').replace(/^<p>([\s\S]*)<\/p>$/, '<p><strong>$1</strong></p>') : text;
      }
    }
    flush();
    return html;
  }

  /** A list, with lists that lie between its items moved into the item above. */
  function list(node) {
    const items = [];
    const walk = (children) => {
      for (const child of children) {
        if (isTag(child, 'li')) {
          const nested = getChildren(child).filter((n) => isTag(n, 'ul', 'ol'));
          const own = getChildren(child).filter((n) => !nested.includes(n));
          const text = itemText(own);
          if (text) items.push(text + nested.map(list).join(''));
          else nested.forEach((n) => addNested(n));
        } else if (isTag(child, 'ul', 'ol')) addNested(child);
        else if (child.type === 'tag') walk(getChildren(child));
      }
    };
    const addNested = (child) => {
      if (items.length) items[items.length - 1] += list(child);
      else walk(getChildren(child));
    };
    walk(getChildren(node));
    if (!items.length) return '';
    const look = hasClass(node, 'phonebook-list') ? ' class="list-columns-2"' : '';
    return `<${node.name}${look}>${items.map((item) => `<li>${item}</li>`).join('')}</${node.name}>`;
  }

  // --- Blocks --------------------------------------------------------------

  const blocks = [];
  let bandStart = 0; // text and cards don't join those before it, which have another background
  const last = () => (blocks.length > bandStart ? blocks[blocks.length - 1] : undefined);
  const plain = new Map(); // cards without a border on the live site, and how many are in a row
  const boxed = new Map(); // cards with a border there, and how many are in a row
  const rows = new Set(); // plain ones with their photo beside the text there
  const circles = new Set(); // those whose photo is round
  const framed = new Set(); // plain ones whose photo has a white frame there
  const unframed = new Set(); // plain ones whose photo has none
  let continues = false; // whether more of the same text, cards or buttons may follow

  let current = null; // what is being read
  /** Whether a paragraph is a centered quote, or the lines right after one, such as its source. */
  function isCenteredQuote(node) {
    if (!node || !isTag(node, 'p') || !/text-align:\s*center/.test(attr(node, 'style') || '')) return false;
    return /^["“]/.test(textOf(node)) || isCenteredQuote(DomUtils.prevElementSibling(node));
  }

  /** Whether text is centered there; only quotes and in bands, because elsewhere that is mostly by accident. */
  function isCentered(node) {
    if (!node || !fitsCenter(node)) return false;
    if (isCenteredQuote(node)) return true;
    let centered = null;
    for (let n = node; n && n !== main; n = n.parent) {
      const style = (attr(n, 'style') || '').match(/text-align:\s*(\w+)/)?.[1];
      if (style || hasClass(n, 'text-center')) centered ??= hasClass(n, 'text-center') || style === 'center';
      if (hasClass(n, 'block')) return !!centered;
    }
    return false;
  }
  const fitsCenter = (node) => !isTag(node, 'ul', 'ol', 'blockquote');

  // The text in a row with a photo. What follows is a section of its own, so that it goes below the photo.
  let besidePhoto = null;

  const levelOfLook = {}; // of paragraphs that look like headings, by their class

  function addText(html) {
    if (!html) return;
    // A second list right after the first one belongs to it.
    const block = last();
    const align = isCentered(current) ? 'center' : undefined;
    if (block?.[0] === 'rich-text-section' && block[1].align === align && block !== besidePhoto) {
      const { body } = block[1];
      const joins = html.startsWith('<ul>') && body.endsWith('</ul>') && continues;
      block[1].body = joins ? body.slice(0, -5) + html.slice(4) : body + html;
    } else blocks.push(['rich-text-section', { body: html, ...(align && { align }) }]);
    continues = true;
  }

  const addBlock = (type, fields, background) =>
    blocks.push(background ? [type, fields, background] : [type, fields]);

  /** Events of LiveWhale. Lists that follow each other look like one, so only the last has the link. */
  function addEvents(widget) {
    const isCards = CARD_WIDGETS.includes(widget);
    const [type, before] = last() ?? [];
    if (type === 'events' && before.style === 'list' && !isCards) {
      delete before.linkLabel;
      delete before.linkUrl;
    }
    addBlock('events', {
      eventsUrl: `${EVENTS}/live/widget/${widget}`,
      ...(isCards ? { style: 'cards', count: 3 } : { style: 'list', showAll: true }),
      ...CALENDARS.find(([section]) => new URL(url).pathname.startsWith(section))[1],
    });
  }

  /** Adds to the block before if that is of the same kind, or starts one. */
  function addItem(type, item, settings, background) {
    const block = last();
    const max = type === 'split-display' ? MAX_ROWS : MAX_CARDS;
    const isSame = block?.[0] === type && block[1].style === settings.style && block[2] === background;
    if (isSame && block[1].items.length < max) block[1].items.push(item);
    else addBlock(type, { ...settings, items: [item] }, background);
  }

  function photo(img) {
    const src = attr(img, 'src') || '';
    if (!/^(https?:)?\/|^\w.*\.\w+$/.test(src)) return null;
    const alt = tidy(attr(img, 'alt') || '').replace(/\.? image link to story$/, '');
    return { url: new URL(src, url).href, alt };
  }

  function addImage(img, caption = '') {
    const file = photo(img);
    if (!file) return;
    const fits = caption && caption.length <= MAX_CAPTION;
    const position = floatOf(img);
    const block = ['image', { photo: file, ...(fits && { caption }), ...(position && { position }) }];
    const row = !position && rowOf(img);
    if (row) inRow.set(block, row);
    blocks.push(block);
    if (caption && !fits) addText(`<p>${escape(caption)}</p>`);
  }

  /** Whether a card there has nothing but a photo and a short line of text, which is its caption. */
  function isCaptionedCard(node) {
    return (
      hasClass(node, 'card') &&
      every(node, (n) => isTag(n, 'img') && !!photo(n)).length === 1 &&
      !first(node, (n) => isTag(n, 'a', 'ul', 'ol', 'figcaption') || isHeading(n)) &&
      every(node, (n) => isTag(n, 'p') && !!textOf(n)).length === 1 &&
      textOf(node).length <= MAX_CAPTION
    );
  }

  const inRow = new Map(); // photos side by side: their block, and what rowOf says

  /**
   * The row of photos that one is in there, or null. Nothing but photos and their captions
   * is in such a row: columns, items of a grid, or photos in one paragraph.
   * @returns {{ cells: Object[], columns: number }|null}
   */
  function rowOf(img) {
    const photosIn = (node) => [node, ...every(node, () => true)].filter((n) => isTag(n, 'img') && !!photo(n) && !(Number(attr(n, 'width')) <= MAX_ICON));
    const captions = (node) =>
      [node, ...every(node, () => true)]
        .filter((n) => (isTag(n, 'figcaption') && !isHidden(n)) || isCaptionedCard(n))
        .map(textOf)
        .join(' ');
    const isCell = (node) => photosIn(node).length === 1 && textOf(node) === captions(node);
    let cell = img;
    while (cell.parent && cell.parent !== main && !hasClass(cell.parent, 'block') && isCell(cell.parent)) cell = cell.parent;
    if (!isCell(cell) || !cell.parent) return null;

    const isColumn = (node) => /(^|\s)col-(\w+-)?([1-9])(\s|$)/.test(attr(node, 'class') || '');
    const isInline = isTag(cell, 'img', 'a', 'span') && Number(attr(img, 'width')) <= MAX_BESIDE;
    if (!isColumn(cell) && !hasClass(cell, 'grid-item') && !isInline) return null;
    const siblings = getChildren(cell.parent).filter((n) => (n.type === 'text' ? !!n.data.trim() : n.type === 'tag' && !isHidden(n)));
    const at = siblings.indexOf(cell);
    let [from, to] = [at, at];
    while (from > 0 && isCell(siblings[from - 1])) from -= 1;
    while (to < siblings.length - 1 && isCell(siblings[to + 1])) to += 1;
    const cells = siblings.slice(from, to + 1);
    if (cells.length < 2) return null;
    const width = Number((attr(cell, 'class') || '').match(/(?:^|\s)col-(?:\w+-)?([1-9])(?:\s|$)/)?.[1]);
    const columns = isInline ? cells.length : width ? Math.floor(12 / width) : Number(gridColumns(cell));
    return { cells, columns: Math.min(Math.max(columns, 2), 4) };
  }

  /** Photos that are side by side there become one block. Rows right below each other do too. */
  function joinPhotos(list) {
    const joined = [];
    for (const block of list) {
      const row = inRow.get(block);
      const above = joined.at(-1);
      if (row && above?.row && above.block[2] === block[2]) above.photos.push(block);
      else joined.push({ block, row, photos: [block] });
    }
    return joined.map(({ block, row, photos }, i) => {
      if (photos.length < 2) return block;
      const items = photos.map(([, { photo: file, caption }]) => ({ photo: file, ...(caption && { caption }) }));
      const auto = items.length === 2 || items.length === 4 ? 2 : 3;
      if (items.length === 2) captionBoth(items, joined[i + 1]?.block);
      const columns = Math.min(row.columns, items.length);
      return ['photo-grid', { items, columns: columns === auto ? 'auto' : String(columns) }, ...block.slice(2)];
    });
  }

  /** "Left: Ann Lee. Right: Bo Ray." below two photos is the caption of each. */
  function captionBoth(items, below) {
    const found = below?.[0] === 'rich-text-section' && below[1].body.match(/^<p>Left: ([^<]+?)\.? Right: ([^<]+?)\.?<\/p>/);
    if (!found || items.some(({ caption }) => caption)) return;
    const texts = found.slice(1).map((html) => textContent(parseDocument(html)));
    if (texts.some((text) => text.length > MAX_CAPTION)) return;
    texts.forEach((caption, i) => Object.assign(items[i], { caption }));
    below[1].body = below[1].body.slice(found[0].length);
  }

  /** The photos in a heading or lead, which only take text here. Icons aren't photos. */
  function addPhotosIn(node) {
    every(node, (n) => isTag(n, 'img') && !(Number(attr(n, 'width')) <= MAX_ICON)).forEach((img) => addImage(img));
  }

  /** Text of a card or lead; `open` starts its paragraphs outside of lists. */
  function cardText(nodes, open) {
    let html = '';
    let loose = [];
    const flush = () => {
      html += paragraphs(loose, open);
      loose = [];
    };
    for (const node of nodes) {
      if (isHidden(node) || isTag(node, 'img', 'figure')) continue;
      if (isBlock(node) || (node.type === 'tag' && first(node, isBlock))) {
        flush();
        if (isTag(node, 'ul', 'ol')) html += list(node);
        else if (isHeading(node)) html += textOf(node) && `<h3>${escape(textOf(node))}</h3>`;
        else html += cardText(getChildren(node), open);
      } else loose.push(node);
    }
    flush();
    return html;
  }

  /**
   * Takes the button out of a card that has only one, for the fields of ours. Null if the
   * heading leads somewhere else, because a card has one link here.
   */
  function cardButton(node, heading) {
    const links = every(node, (n) => isTag(n, 'a') && hasClass(n, 'btn'));
    const button = links.length === 1 && readButton(links[0]);
    if (!button || !/^(https?:|\/)/.test(button.url) || hasClass(links[0], 'dropdown-toggle')) return null;
    if (first(node, (n) => hasClass(n, 'modal'))) return null;
    const link = heading && first(heading, (n) => isTag(n, 'a'));
    if (link && href(attr(link, 'href') || '') !== button.url) return null;
    DomUtils.removeElement(links[0]);
    const { label, url: to, style } = button;
    // "Read More" says nothing by itself, so then the heading is the link.
    return heading && GENERIC_LINK.test(label) ? { url: to } : { url: to, buttonLabel: label, buttonStyle: style };
  }

  function addCard(node, heading) {
    const img = first(node, (n) => isTag(n, 'img') && !!photo(n));
    const button = cardButton(node, heading);
    const link = first(heading, (n) => isTag(n, 'a'));
    // Everything beside the heading, wherever the image left it
    const rest = getChildren(heading.parent).filter((n) => n !== heading);
    const card = hasClass(node, 'card') ? node : first(node, (n) => hasClass(n, 'card'));
    // The links at the bottom of a card are outside of the part with its text.
    const isBelow = (n) => hasClass(n, 'list-group') || (hasClass(heading.parent, 'card-header') && hasClass(n, 'card-body'));
    const lists = card && card !== heading.parent ? getChildren(card).filter(isBelow) : [];
    // What a "More Information" button opens in a dialog there is part of the text here.
    const dialog = first(node, (n) => hasClass(n, 'modal'));
    const details = dialog && first(dialog, (n) => hasClass(n, 'modal-body'));
    const more = dialog && first(dialog, (n) => isTag(n, 'a') && !isIn(n, details) && !!attr(n, 'href'));
    const answers = every(node, (n) => hasClass(n, 'dialog-text') && !isIn(n, heading.parent));
    // What the item of a grid says above its card, such as "Department Chair"
    const label = hasClass(node, 'grid-item') && getChildren(node).find((n) => hasClass(n, 'h3') && n !== heading && !!textOf(n));
    const isRepeated = label && rest.some((n) => textOf(n) === textOf(label));
    const intro = label && !isRepeated && !rest.includes(label) ? `<p><strong>${escape(textOf(label))}</strong></p>` : '';
    const text = intro + cardText([...rest, ...lists, ...answers]) + (details ? cardText(getChildren(details)) : '');
    const to = link || more;
    addItem(
      'cards',
      {
        heading: { text: textOf(heading), level: 'h2' },
        ...(to && { url: href(attr(to, 'href')) }),
        ...(img && { photo: photo(img) }),
        ...(text && { text }),
        ...button,
      },
      { columns: '2' },
    );
    const item = last()[1].items.at(-1);
    if (card) {
      boxed.set(item, isBesideOthers(card) ? gridColumns(node) : '1');
      return;
    }
    // Its photo is beside the text there; a list of them can be in the item of a grid.
    const isRow = hasClass(node, 'media') || !!first(node, (n) => hasClass(n, 'media') && isIn(heading, n));
    const isAlone = hasClass(node, 'media') || (isRow && !/\bgrid-group-/.test(attr(node.parent, 'class') || ''));
    plain.set(item, isAlone ? '1' : gridColumns(node));
    if (isRow) rows.add(item);
    if (img && ['img-circle', 'rounded-circle'].some((name) => hasClass(img, name))) circles.add(item);
    if (!img || isRow) return;
    const hasFrame = first(node, (n) => hasClass(n, 'thumbnail') && !!first(n, (child) => child === img));
    (hasFrame ? framed : unframed).add(item);
  }

  /** The first line of a card without a heading, if that is only a link, such as to a story. */
  function linkLine(card) {
    const line = first(card, (n) => isTag(n, 'p') && !!textOf(n));
    const link = line && first(line, (n) => isTag(n, 'a'));
    return link && textOf(link) === textOf(line) ? line : null;
  }

  /**
   * A card with a photo and no heading, whose text starts with a link, such as "Photos of a performance."
   * That sentence becomes the heading, and the link that of the card.
   */
  function readLinkedCard(node) {
    const card = hasClass(node, 'card') ? node : first(node, (n) => hasClass(n, 'card'));
    const body = card && first(card, (n) => hasClass(n, 'card-text'));
    const [img, ...others] = card ? every(card, (n) => isTag(n, 'img')) : [];
    const file = body && img && !others.length && photo(img);
    if (!file || textOf(card) !== textOf(body) || first(card, (n) => isTag(n, 'iframe', 'table') || hasClass(n, 'btn'))) return null;
    const html = cardText(getChildren(body));
    const [, url, label, paragraph] = html.match(/^<p><a href="([^"]+)">([^<]+)<\/a>(.*?)<\/p>/) || [];
    // Not at the period of an abbreviation, such as "Dr."
    const [, sentence, end, more] = paragraph?.match(/^(|.*?[\p{L}\d]{4})((?:<\/em>)?[.!?]?(?:<\/em>)?)(?:\s+(?=\p{Lu})(.*))?$/u) || [];
    if (sentence === undefined || /<(?!\/?em>)/.test(sentence)) return null;
    const title = textOf(parseDocument(label + sentence + end)).replace(/\.$/, '');
    if (title.length > MAX_LINKED_TITLE) return null;
    const text = (more ? `<p>${more}</p>` : '') + html.slice(html.indexOf('</p>') + 4);
    return {
      item: { heading: { text: title, level: 'h2' }, url: url.replaceAll('&amp;', '&'), photo: file, ...(text && { text }) },
      columns: isBesideOthers(card) ? gridColumns(node) : '1',
    };
  }

  /** A card that is only a number, what it counts, and a picture for decoration. */
  function readNumber(node) {
    const number = first(node, (n) => isHeading(n) && !!textOf(n));
    if (!number || !/^[$€]?[\d.,]+\s?[%KMB+]?$/.test(textOf(number)) || first(node, (n) => isTag(n, 'a'))) return null;
    const label = tidy(textNodes(node).filter((n) => !isIn(n, number)).map((n) => n.data).join(' '));
    const img = first(node, (n) => isTag(n, 'img'));
    const file = img ? decodeURI(attr(img, 'src') || '') : '';
    const icon = NUMBER_ICONS[file.match(/px(-\d)?\.png$/)?.[0]];
    return label && { number: textOf(number), label, ...(icon && { icon }) };
  }

  /** Someone with a round photo, a job title and contact details. */
  function readContact(node) {
    const img = first(node, (n) => isTag(n, 'img') && hasClass(n, 'rounded-circle') && !!photo(n));
    const mail = first(node, (n) => isTag(n, 'a') && /^mailto:/.test(attr(n, 'href') || ''));
    const name = first(node, (n) => hasClass(n, 'h4') && !!textOf(n));
    if (!img || !mail || !name) return null;
    const link = first(name, (n) => isTag(n, 'a') && !!attr(n, 'href'));
    const rows = every(node, (n) => isTag(n, 'p') && n !== name && !!textOf(n)).flatMap((n) =>
      inline(getChildren(n)).map((line) => tidy(line.replace(/<[^>]*>/g, ''))),
    );
    const phone = rows.find((line) => /^[\d\s().-]{10,}/.test(line));
    const jobTitle = rows.find((line) => line && line !== phone && !line.includes('@'));
    return {
      name: textOf(name),
      photo: { ...photo(img), alt: textOf(name) },
      email: attr(mail, 'href').replace(/^mailto:/, ''),
      ...(jobTitle && { jobTitle: jobTitle.replace(/&amp;/g, '&') }),
      ...(phone && { phone }),
      ...(link && { url: href(attr(link, 'href')) }),
    };
  }

  /** Cards per row of a grid. The live site sets them by script, for each kind of grid or for all at once. */
  function gridColumns(item) {
    if (hasClass(item.parent?.parent, 'grid4col')) return '4';
    const scripts = every(main, (n) => n.type === 'script').map((n) => textContent(n)).join('\n');
    for (const [, name, size] of scripts.matchAll(/'\.grid-item(?:\.([\w-]+))?'\s*\)\.addClass\(\s*'col-\w+-(\d+)'/g)) {
      if (name ? hasClass(item, name) : hasClass(item, 'grid-item')) return { 3: '4', 4: '3' }[size] || '2';
    }
    return '2';
  }

  /** Whether a card is in a grid or column. Without one it is as wide as the text there. */
  function isBesideOthers(card) {
    for (let n = card; n && n !== main; n = n.parent) {
      if (/(^|\s)(col(-|\s|$)|grid|card-(deck|group|columns)|d-(md-|lg-)?flex)/.test((n !== card && attr(n, 'class')) || '')) return true;
    }
    return false;
  }

  /** The item of a grid that something is in, or the thing itself. */
  function gridItemOf(node) {
    for (let n = node; n && n !== main; n = n.parent) if (hasClass(n, 'grid-item')) return n;
    return node;
  }

  /** Cards look here as they do there; those with different kinds of photos are in boxes, two in a row. */
  function styleCards() {
    for (const [type, block] of blocks) {
      if (type !== 'cards') continue;
      const perRow = new Set(block.items.map((item) => boxed.get(item)));
      const upright = block.items.filter((item) => boxed.has(item) && isUpright(item.photo?.url || ''));
      if (upright.length > block.items.length / 2) block.photoShape = 'square'; // less is cut off
      if (perRow.size === 1 && !perRow.has(undefined)) block.columns = [...perRow][0];
      const columns = new Set(block.items.map((item) => plain.get(item)));
      if (columns.size !== 1 || columns.has(undefined)) continue;
      const photos = block.items.filter((item) => item.photo);
      if (photos.length && block.items.every((item) => rows.has(item))) {
        const style = photos.every((item) => circles.has(item)) ? 'round' : 'beside';
        Object.assign(block, { style, columns: [...columns][0] });
        continue;
      }
      if (![framed, unframed].some((set) => photos.every((item) => set.has(item)))) continue;
      // Photos without a frame show whole there, so square ones, such as portraits, stay square.
      const isSquare = photos.length > 0 && photos.every((item) => unframed.has(item) && SQUARE.test(item.photo.url));
      Object.assign(block, { style: 'framed', columns: [...columns][0], ...(isSquare && { photoShape: 'square' }) });
    }
  }

  /** Slides with a name, "Study: You'll ...", are cards: nothing gets missed there. */
  function addSlides(slides) {
    // With a heading and text beside each photo they are cards too.
    const besides = slides.map(readSlideBeside);
    if (besides.length && besides.every(Boolean)) {
      return besides.forEach((item) => addItem('cards', item, { columns: slides.length === 3 ? '3' : '2' }));
    }
    const isNamed = (slide) => {
      const caption = first(slide, (n) => hasClass(n, 'carousel-caption'));
      return !!caption && SLIDE_NAME.test(rawText(caption));
    };
    const items = slides.map((slide) => {
      const img = first(slide, (n) => isTag(n, 'img') && !!photo(n));
      const caption = first(slide, (n) => hasClass(n, 'carousel-caption'));
      const text = caption && cardText(getChildren(caption));
      return img && { photo: photo(img), ...(text && { caption: text }) };
    });
    const fits = items.length > 1 && items.length <= MAX_CARDS && items.every(Boolean);
    if (fits && !slides.some(isNamed)) addBlock('carousel', { items });
    else slides.forEach(addSlide);
  }

  function readSlideBeside(slide) {
    const heading = first(slide, (n) => (isHeading(n) || hasClass(n, 'h4')) && !!textOf(n));
    const img = first(slide, (n) => isTag(n, 'img') && !!photo(n));
    if (!heading || !img || first(slide, (n) => hasClass(n, 'carousel-caption'))) return null;
    const link = first(heading, (n) => isTag(n, 'a') && !!attr(n, 'href'));
    const text = cardText(getChildren(heading.parent).filter((n) => n !== heading));
    return {
      heading: { text: textOf(heading), level: 'h2' },
      ...(link && { url: href(attr(link, 'href')) }),
      photo: photo(img),
      ...(text && { text }),
    };
  }

  /** A slide has no heading, but its text starts with one: "Study: You'll ..." */
  function addSlide(slide) {
    const img = first(slide, (n) => isTag(n, 'img'));
    const caption = first(slide, (n) => hasClass(n, 'carousel-caption'));
    const heading = caption && rawText(caption).match(SLIDE_NAME);
    if (!img) return getChildren(slide).forEach(walk);
    if (!heading) {
      addImage(img, caption ? textOf(caption) : '');
      return;
    }
    let skip = heading[0].length;
    for (const node of textNodes(caption)) {
      const cut = Math.min(skip, node.data.length);
      node.data = node.data.slice(cut);
      skip -= cut;
      if (!skip) break;
    }
    addItem(
      'cards',
      {
        heading: { text: tidy(heading[1]), level: 'h2' },
        photo: photo(img),
        text: cardText(getChildren(caption)),
      },
      { columns: '2' },
    );
  }

  /** Big numbers, each with a line below that says what they count. */
  function addNumbers(node) {
    const items = every(node, (n) => hasClass(n, 'large-stats-numbers')).map((number) => ({
      number: textOf(number),
      label: textOf(getChildren(number.parent).filter((n) => n !== number)),
    }));
    const heading = first(node, isHeading);
    if (heading) walk(heading);
    const fits = ({ number, label }) =>
      number && label && number.length <= MAX_STAT.number && label.length <= MAX_STAT.label;
    const links = every(node, (n) => isTag(n, 'a') && hasClass(n, 'btn'));
    if (items.length <= MAX_STATS && items.every(fits)) {
      addBlock('stats', { items }, colorOf(node));
      return links.forEach(walk);
    }
    const lines = items.map(({ number, label }) => `<li><p><strong>${escape(number)}</strong> ${escape(label)}</p></li>`);
    addText(`<ul>${lines.join('')}</ul>`);
    links.forEach(walk);
  }

  /** The color behind something, by the name it has here; undefined for none. */
  function colorOf(node) {
    for (let n = node; n && n !== main; n = n.parent) {
      const name = Object.keys(BACKGROUNDS).find((color) => hasClass(n, color));
      if (name) return BACKGROUNDS[name];
    }
    return undefined;
  }

  /**
   * A list that T4 makes of people's profiles, if it only has their names, photos and jobs.
   * Comments say what T4 put where: content type 248 is a profile.
   */
  function readProfiles(node) {
    if (!/\bpagedrows-\d/.test(attr(node, 'class') || '')) return null;
    const nodes = getChildren(node);
    const rows = nodes.filter((n) => n.type === 'tag');
    const marks = nodes.filter((n) => n.type === 'comment' && /\bct:248\b/.test(n.data));
    if (!rows.length || marks.length !== rows.length) return null;
    const isGrid = hasClass(node, 'profile-spotlight-grid');
    const style = isGrid ? 'round' : isTag(node, 'ul') && hasClass(node, 'media-list') ? 'beside' : 'links';
    const items = rows.map((row) => {
      const link = first(row, (n) => isTag(n, 'a') && !!textOf(n));
      const path = link && href(attr(link, 'href'));
      const text = every(row, (n) => isTag(n, 'p') && !!textOf(n) && !hasClass(n, 'small') && !first(n, (a) => a === link));
      return path?.startsWith('/') && !text.length && { name: textOf(link), path, style };
    });
    return items.every(Boolean) ? items : null;
  }

  /** The heading, text and link beside a photo, or null if there is more than that. */
  function readBeside(img, text) {
    const headings = every(text, (n) => isHeading(n) && !!textOf(n));
    const links = every(text, (n) => isTag(n, 'a') && hasClass(n, 'btn'));
    const file = photo(img);
    if (headings.length !== 1 || links.length > 1 || !file) return null;
    if (first(text, (n) => isTag(n, 'img', 'iframe', 'table'))) return null;
    const [heading] = headings;
    const button = links[0] && readButton(links[0]);
    const isLink = (n) => n === links[0] || (!!links[0] && !!first(n, (child) => child === links[0]));
    const body = cardText(getChildren(heading.parent).filter((n) => n !== heading && !isLink(n)));
    return {
      heading: { text: textOf(heading), level: 'h2' },
      photo: file,
      ...(body && { text: body }),
      ...(button && { linkLabel: button.label, linkUrl: button.url, linkStyle: button.style }),
    };
  }

  /** Someone in a list with a photo on the left, a job title, and a link to the phonebook for contact. */
  function readStaffRow(node) {
    const { item } = splitColumns(node) || {};
    if (!item) return null;
    const link = first(node, (n) => isTag(n, 'a') && /^contact( form)?$/i.test(textOf(n)) && /phonebook/.test(attr(n, 'href')));
    const [jobTitle, phone, ...others] = every(node, (n) => isTag(n, 'p') && !!textOf(n) && !first(n, (a) => a === link)).map(textOf);
    if (!link || !/^[\d\s().-]{10,}$/.test(phone || '') || others.length) return null;
    const name = item.heading.text;
    return {
      name,
      // A faded shield stands for a missing photo.
      ...(!/logofade/.test(item.photo.url) && { photo: { ...item.photo, alt: name } }),
      jobTitle,
      phone,
      url: href(attr(link, 'href')),
      style: 'beside',
    };
  }

  /**
   * A student with a photo, lines such as "Major: Biology" or "Faculty Mentor: Ann Lee", and
   * a class year in the name or a line of its own. In a row, a card, or a photo with the
   * text beside it in a grid.
   */
  function readStudent(node) {
    const row = splitColumns(node)?.item;
    // A row can also be a grid with many cards.
    const [card, ...others] = row ? [] : every(node, (n) => hasClass(n, 'card-body') || hasClass(n, 'media-body'));
    if (others.length || (card && first(card, (n) => isTag(n, 'a')))) return null;
    const heading = card && first(card, (n) => (isHeading(n) || hasClass(n, 'h4')) && !!textOf(n));
    const img = heading && first(node, (n) => isTag(n, 'img') && !!photo(n));
    const name = row ? row.heading.text : heading && textOf(heading);
    const text = row ? row.text : heading && cardText(getChildren(heading.parent).filter((n) => n !== heading));
    if (!name || !text || (!row && !img)) return null;
    const words = text.replace(/<\/?(strong|em)>/g, '');
    const isStudent = /\s['‘’]\d\d$/.test(name)
      ? /^<p>Majors?:|(<p>|<br>)Faculty Mentors?:/.test(words)
      : /(<p>|<br>)Majors?:/.test(words) && /(<p>|<br>)Graduation Year:/.test(words);
    if (!isStudent) return null;
    const isBeside = card && hasClass(card, 'media-body');
    return {
      name,
      photo: { ...(row ? row.photo : photo(img)), alt: name },
      text,
      style: row || isBeside ? 'beside' : 'boxed',
      // More than two next to each other would leave little room for the text.
      ...(isBeside && gridColumns(gridItemOf(node)) !== '1' && { columns: '2' }),
    };
  }

  /**
   * A row with a photo on the left, and text that starts with a name in bold, such as the bio of an artist.
   * A name on a line of its own only becomes the heading; one that starts a sentence also stays in it.
   * The card has one link, so a link on only the start of that line is for all of it here.
   */
  function readNamed(node) {
    const columns = getChildren(node).filter((n) => n.type === 'tag' && !isHidden(n));
    if (!(hasClass(node, 'row') || isTag(node, 'tr')) || columns.length !== 2 || textOf(columns[0])) return null;
    const [img, ...others] = every(columns[0], (n) => isTag(n, 'img'));
    const file = !others.length && img && photo(img);
    if (!file || first(columns[1], (n) => isHeading(n) || isTag(n, 'img', 'iframe', 'table') || hasClass(n, 'btn'))) return null;
    const html = cardText(getChildren(columns[1]));
    const [found, name, end] = html.match(/^<p><strong>((?:(?!<\/strong>).)+)<\/strong>(<br>|<\/p>|,? (?=\p{L}))/u) || [];
    const isSentence = end?.endsWith(' ');
    const rest = found && html.slice(found.length);
    const text = isSentence ? `<p>${name}${end}${rest}` : end === '<br>' ? `<p>${rest}` : rest;
    const words = textOf(parseDocument(name || ''));
    if (!text || words.length > MAX_NAME) return null;
    const link = name.match(/^<a href="([^"]+)">[^<]*<\/a>[^<]*$/)?.[1];
    const level = blocks.some(([, { body }]) => body?.includes('<h2>')) ? 'h3' : 'h2';
    return {
      item: { heading: { text: words, level }, ...(link && { url: link.replaceAll('&amp;', '&') }), photo: file, text },
      size: hasClass(columns[0], 'col-md-4') ? 'large' : 'small',
    };
  }

  /** The photo and text of a row that has only those two, each in a column. */
  function splitColumns(node) {
    const columns = getChildren(node).filter((n) => n.type === 'tag' && !isHidden(n));
    if (!hasClass(node, 'row') || columns.length !== 2) return null;
    const isPanel = hasClass(node, 'sd-bg');
    // Only panels can have the photo on the right, where they do as well.
    const side = columns.findIndex((n) => !textOf(n) && every(n, (img) => isTag(img, 'img')).length === 1);
    if (side < 0 || (side === 1 && !isPanel)) return null;
    const item = readBeside(first(columns[side], (n) => isTag(n, 'img')), columns[1 - side]);
    return item && { item, style: isPanel ? 'panels' : 'plain' };
  }

  /**
   * The lines of a table that only puts a list of links in columns, and how many columns:
   * one row, with mostly links, each in a paragraph of its own. Null for anything else.
   */
  function linkColumns(table) {
    if (!isTag(table, 'table')) return null;
    const rows = every(table, (n) => isTag(n, 'tr') && !isHidden(n));
    if (rows.length !== 1) return null;
    const cells = getChildren(rows[0]).filter((n) => isTag(n, 'td') && !!textOf(n));
    const lines = cells.flatMap((cell) => getChildren(cell).filter((n) => !!textOf(n)));
    const isList = lines.every((n) => isTag(n, 'p')) && lines.filter(isOnlyLink).length > lines.length / 2;
    return isList && cells.length > 1 ? { lines, columns: cells.length } : null;
  }

  /** Whether the text of something is that of one link. */
  function isOnlyLink(node) {
    const link = first(node, (n) => isTag(n, 'a') && !hasClass(n, 'btn'));
    return !!link && textOf(link) === textOf(node);
  }

  /** The cells of a grid that has only one link in each, and how many are in a row; null for any other grid. */
  function linkGrid(node) {
    if (!hasClass(node, 'row')) return null;
    const cells = getChildren(node).filter((n) => n.type === 'tag' && !isHidden(n));
    const lines = cells.filter((n) => !!textOf(n));
    const widths = new Set(cells.map((n) => attr(n, 'class')?.match(/(?:^|\s)col-(?:sm|md|lg)-(\d+)(?=\s|$)/)?.[1]));
    const [width] = widths;
    const isPlain = (n) => isOnlyLink(n) && !first(n, (child) => isTag(child, 'img', 'iframe', 'table') || isHeading(child));
    if (widths.size !== 1 || !(width <= 6) || lines.length < 2 || !lines.every(isPlain)) return null;
    return { lines, columns: Math.floor(12 / width) };
  }

  /** Lines with links as one list, without bullets and with as many columns as there. */
  function addColumnList({ lines, columns: perRow }) {
    const items = lines.map((n) => itemText(getChildren(n))).filter(Boolean);
    const columns = Math.min(perRow, MAX_LIST_COLUMNS);
    addText(`<ul class="list-none list-columns-${columns}">${items.map((item) => `<li>${item}</li>`).join('')}</ul>`);
    continues = false; // a list below it is another one
  }

  /** The paragraphs, list items and headings of a cell, or the cell itself if it has other text too. */
  function linesIn(cell) {
    const isLine = (n) => isTag(n, 'p', 'li') || isHeading(n);
    const lines = every(cell, (n) => isLine(n) && !first(n, isLine) && !!textOf(n));
    const letters = (nodes) => rawText(nodes).replace(/\s/g, '');
    if (letters(lines) === letters(cell)) return lines;
    return [cell];
  }

  /** The cells of a table by row, as tables.js takes them, each with its nodes. */
  function readCells(table) {
    return every(table, (n) => isTag(n, 'tr') && !isHidden(n)).map((row) => {
      const cells = getChildren(row).filter((n) => isTag(n, 'td', 'th') && !isHidden(n));
      return cells.flatMap((cell) => {
        const nodes = linesIn(cell);
        const isHeadline = nodes.length === 1 && !!first(cell, isHeading);
        // One that goes across the whole table is a heading for the rows below it.
        const width = cells.length > 1 ? Number(attr(cell, 'colspan')) || 1 : 1;
        return Array(width).fill({ cell, nodes, lines: nodes.map(textOf), isHeading: isHeadline });
      });
    });
  }

  /** The heading right above, or above one paragraph that introduces the table; '' if there is none. */
  const headingAbove = () => {
    const [, text] = (last()?.[1].body || '').match(/<h[2-5]>((?:(?!<h[2-5]>).)*?)<\/h[2-5]>(?:<p>(?:(?!<\/p>).)*<\/p>)?$/) || [];
    return text ? textOf(parseDocument(text)) : '';
  };

  /** A table with values to compare; whether it was one. */
  function addDataTable(cells) {
    if (isLayoutTable(cells) || cells.some((row) => row.some(({ cell }) => !!first(cell, (n) => isTag(n, 'img', 'a', 'table'))))) {
      return false;
    }
    const table = toTable(cells);
    if (!isTable(table) || tableError(table)) return false;
    const heading = headingAbove();
    // The heading of the first column often says what the table is about.
    const names = table.columns[0].text;
    const topic = tableTopic || title;
    const tableTitle = heading || (names ? `${topic}, by ${names.toLowerCase()}` : topic);
    addBlock('data-table', { title: tableTitle, ...(heading && { showTitle: false }), table });
    return true;
  }

  /** Names or other short lines that a table only puts side by side, as lists with columns. */
  function addLists(cells) {
    if (!cells.some((row) => row.some(({ lines }) => lines.length > 1))) return false;
    const parts = []; // { heading?, lines }
    const columns = Math.max(...cells.map((row) => row.length));
    for (let x = 0; x < columns; x++) {
      for (const node of cells.flatMap((row) => row[x]?.nodes || [])) {
        const isHeader = isTag(node, 'th') || isTag(node.parent, 'th');
        const heading = isHeading(node) || isHeader ? node : first(node, isHeading);
        if (heading) parts.push({ heading, lines: [] });
        else if (parts.length) parts.at(-1).lines.push(node);
        else parts.push({ lines: [node] });
      }
    }
    if (parts.some(({ heading, lines }) => (heading && !lines.length) || (lines.length > 1 && !fitsList(lines.map(textOf))))) {
      return false;
    }
    for (const { heading, lines } of parts) {
      if (heading && !isHeading(heading)) {
        const tag = blocks.some(([, { body }]) => body?.includes('<h2>')) ? 'h3' : 'h2';
        addText(`<${tag}>${escape(textOf(heading))}</${tag}>`);
      } else if (heading) walk(heading);
      if (lines.length === 1) {
        addText(paragraphs(getChildren(lines[0])));
        continue;
      }
      const items = lines.map((n) => `<li>${paragraphs(getChildren(n))}</li>`).join('');
      // How wide it gets, by the lines that its line breaks make
      const widths = lines.flatMap((n) => inline(getChildren(n)).map((line) => line.replace(/<[^>]*>/g, '')));
      const look = listClass(widths, heading ? 1 : columns);
      addText(`<ul${look && ` class="${look}"`}>${items}</ul>`);
      continues = false; // a list below it is another one
    }
    return true;
  }

  /** The address of the photo behind something, or null. */
  function backgroundOf(node) {
    const src = (attr(node, 'style') || '').match(/background-image:\s*url\(\s*["']?([^"')]+)/)?.[1];
    return src ? new URL(src.trim(), url).href : null;
  }

  /** Text with buttons on a photo, or on a color given in `look`. */
  function addBand(node, look = {}) {
    const heading = first(node, (n) => isHeading(n) && !!textOf(n));
    const subhead = first(node, (n) => hasClass(n, 'lead') && !!textOf(n));
    const isShort = subhead && textOf(subhead).length <= MAX_SUBHEAD;
    const links = every(node, (n) => isTag(n, 'a') && hasClass(n, 'btn'));
    const buttons = links.map(readButton).filter(Boolean);
    const isGift = buttons.length === 1 && !subhead && GIFT_BUTTON.test(buttons[0].label);
    const headline = heading ? textOf(heading) : isGift && GIFT_HEADLINE;
    if (!headline) return getChildren(node).forEach(walk);
    blocks.push([
      'cta-band',
      {
        headline,
        ...(backgroundOf(node) && { photo: { url: backgroundOf(node), alt: '' } }),
        ...look,
        ...(isShort && { subhead: textOf(subhead) }),
        buttons: buttons.slice(0, MAX_BAND_BUTTONS).map(({ label, url: to }) => ({ label, url: to })),
      },
    ]);
    if (subhead && !isShort) walk(subhead);
    links.filter(readButton).slice(MAX_BAND_BUTTONS).forEach(walk);
  }

  /** The email and phone below the name of a quote, with what stands before them, such as "Email:". */
  function contactNodes(cite) {
    const contact = first(cite, (n) => isTag(n, 'a') && /^(mailto|tel):/.test(attr(n, 'href') || ''));
    if (!contact) return [];
    const nodes = getChildren(contact.parent);
    const heading = nodes.findLastIndex((n) => isHeading(n) && isBefore(n, contact));
    return nodes.slice(heading < 0 ? nodes.indexOf(contact) : heading + 1);
  }

  /** Someone's words beside their portrait; `contact` is the HTML of their email and phone. */
  function readPortraitQuote(node) {
    const words = first(node, (n) => isTag(n, 'blockquote'));
    const text = words && first(words, (n) => isTag(n, 'p') && !!textOf(n));
    const cite = first(node, (n) => isTag(n, 'cite', 'footer'));
    const link = cite && first(cite, (n) => isTag(n, 'a') && /\w/.test(textOf(n)));
    const img = first(node, (n) => isTag(n, 'img') && !!photo(n));
    if (!text || !link || !img) return null;
    const name = textOf(link).replace(/,$/, '');
    const contact = contactNodes(cite);
    const about = textNodes(cite).filter((n) => !contact.some((part) => n === part || isIn(n, part)));
    const quote = {
      quote: textOf(text).replace(/^[“"]|[”"]$/g, ''),
      name,
      detail: tidy(about.map((n) => n.data).join('')).replace(textOf(link), '').replace(/^[\s,]+/, ''),
      url: href(attr(link, 'href')),
      photo: { ...photo(img), alt: name },
      photoPosition: textNodes(node).some((n) => n.data.trim() && isBefore(n, img)) ? 'right' : 'left',
    };
    return { quote, contact: paragraphs(contact) };
  }

  /** Whether one thing comes before another in the page. */
  const isBefore = (a, b) => !!(DomUtils.compareDocumentPosition(a, b) & 2);

  /** What is in an item of an accordion: text with blocks in between (content.js). */
  function readContent(panel, { text: topic, level }) {
    const outer = { top, tableTopic, bandStart, continues };
    const start = blocks.length;
    const headings = every(panel, (n) => isHeading(n) && !!textOf(n) && !isParagraph(textOf(n)));
    top = Math.min(...headings.map((n) => Number(n.name[1])));
    tableTopic = topic;
    bandStart = start;
    getChildren(panel).forEach(walk);
    const found = joinPhotos(blocks.splice(start));
    ({ top, tableTopic, bandStart, continues } = outer);

    const parts = [];
    for (const [type, fields] of found) {
      if (type === 'rich-text-section') parts.push({ text: fields.body });
      else if (IN_ACCORDION.includes(type)) parts.push({ type, fields });
      else parts.push(...asContent(fields));
    }
    // Its headings are h2 and h3 so far.
    return shiftHeadings(joinText(parts), 1, level);
  }

  /** Cards and such, which can't be in an accordion, as text, photos and buttons. */
  function asContent({ items, ...fields }) {
    if (items) return items.flatMap(asContent);
    const heading = fields.heading?.text || fields.headline || fields.name || fields.title;
    const title = heading && (fields.url ? `<a href="${escape(fields.url)}">${escape(heading)}</a>` : escape(heading));
    const { number, label, subhead, quote, detail, jobTitle, phone, email } = fields;
    const lines = [number && `<strong>${escape(number)}</strong> ${escape(label)}`]
      .concat([subhead, quote, detail, jobTitle, phone].map((line) => line && escape(line)))
      .concat(email && `<a href="mailto:${escape(email)}">${escape(email)}</a>`)
      .filter(Boolean);
    const html = lines.map((line) => `<p>${line}</p>`).join('');
    const text = `${title ? `<h2>${title}</h2>` : ''}${html}${fields.text || fields.caption || ''}`;
    const buttons = fields.buttons || (fields.linkUrl ? [{ label: fields.linkLabel, url: fields.linkUrl }] : []);
    return [
      fields.photo && { type: 'image', fields: { photo: fields.photo } },
      text && { text },
      buttons.length && { type: 'buttons', fields: { items: buttons, columns: '2' } },
    ].filter(Boolean);
  }

  const joinText = (parts) =>
    parts.reduce((joined, part) => {
      const before = joined.at(-1);
      if (part.text && before?.text) before.text += part.text;
      else joined.push(part);
      return joined;
    }, []);

  /** An item of an accordion. */
  function addAccordionItem(node, toggle) {
    const panel = first(main, (n) => attr(n, 'id') === attr(toggle, 'href').slice(1));
    const isInTable = (n) => every(panel, (t) => isTag(t, 'table')).some((table) => isIn(n, table));
    const images = every(panel, (n) => isTag(n, 'img') && !!photo(n) && !isInTable(n));
    // A button that is a picture; one without alt text stays a photo
    const pictured = images.filter((n) => isTag(n.parent, 'a') && !textOf(n.parent) && !!photo(n).alt);
    for (const img of pictured) {
      const isGift = /give now|make a gift/i.test(attr(img, 'alt') || '');
      if (isGift) img.parent.attribs.class = 'btn';
      DomUtils.replaceElement(img, textNode(isGift ? 'Make a gift' : photo(img).alt));
    }
    const hasSection = blocks.some(([, block]) => block.body?.includes('<h2>'));
    const heading = { text: textOf(toggle), level: hasSection ? 'h3' : 'h2' };
    const body = readContent(panel, { text: heading.text, level: Number(heading.level[1]) });
    const block = last();
    const item = {
      heading,
      body,
      ...(hasClass(panel, 'show') && { openByDefault: true }),
    };
    const style = ACCORDION_STYLES[Object.keys(ACCORDION_STYLES).find((name) => hasClass(node, name))];
    if (block?.[0] === 'accordion' && block[1].style === style) block[1].items.push(item);
    else addBlock('accordion', { ...(style && { style }), allowMultipleOpen: true, items: [item] });
  }

  /** The table's columns, if each has a heading at its top; null for other tables. */
  function headedColumns(table) {
    const rows = every(table, (n) => isTag(n, 'tr') && !isHidden(n) && !!textOf(n));
    const cells = rows.map((row) => getChildren(row).filter((n) => isTag(n, 'td', 'th')));
    const [heads, ...others] = cells;
    const areHeadings = heads?.length > 1 && heads.every((n) => !!first(n, isHeading));
    if (!areHeadings || !others.length || others.some((row) => row.length !== heads.length)) return null;
    return heads.map((head, i) => [head, ...others.map((row) => row[i])]);
  }

  /** Whether a paragraph is a quote that is only indented there: in quotation marks, or long and all in italics. */
  function isIndentedQuote(node) {
    const style = (isTag(node, 'p') && attr(node, 'style')) || '';
    const text = textOf(node);
    if (!(Number(style.match(/padding-left:\s*(\d+)px/)?.[1]) >= 20) || /text-indent/.test(style) || first(node, (n) => isTag(n, 'img'))) return false;
    const isItalic = every(node, (n) => isTag(n, 'em', 'i')).some((n) => textOf(n) === text);
    return /^["“]./.test(text) || (isItalic && text.length > MAX_LINE && !/^[[(*–—-]/.test(text));
  }

  /** Quotes that follow each other are one. */
  function addIndentedQuote(node) {
    const quote = paragraphs(getChildren(node));
    const block = last();
    const body = block?.[0] === 'rich-text-section' && block !== besidePhoto && block[1].body;
    const previous = DomUtils.prevElementSibling(node);
    if (body && body.endsWith('</blockquote>') && previous && isIndentedQuote(previous)) {
      block[1].body = body.replace(/<\/blockquote>$/, () => `${quote}</blockquote>`);
    } else addText(`<blockquote>${quote}</blockquote>`);
  }

  function addQuote(node) {
    const source = first(node, (n) => isTag(n, 'footer', 'cite'));
    // Without a source it can be anything that is indented, such as an address.
    const words = every(node, (n) => isTag(n, 'p') && !!textOf(n) && !(source && isIn(n, source)));
    const quote = source ? (words.length ? words : [node]).map((n) => paragraphs(getChildren(n))).join('') : cardText(getChildren(node));
    const by = source
      ? textNodes(source).map((n) => tidy(n.data)).filter(Boolean).join(', ')
      : '';
    addText(
      `<blockquote>${quote}</blockquote>${by && `<p>${escape(by)}</p>`}`,
    );
  }

  // The highest heading in the text becomes an h2, the ones below it an h3.
  const inCard = (node) => {
    for (let n = node.parent; n && n !== main; n = n.parent) {
      if (['grid-item', 'media-body', 'card', 'accordion-item', 'bg-primary', 'blockquote-footer'].some((name) => hasClass(n, name))) {
        return true;
      }
    }
    return false;
  };
  const levels = every(main, (n) => isHeading(n) && !isHeadline(n) && !!textOf(n) && !inCard(n))
    .filter((n) => !hasClass(n, 'media-heading') && !isParagraph(textOf(n)))
    .map((n) => Number(n.name[1]));
  let top = Math.min(...levels);
  let tableTopic = null; // what a table without a heading is about; null for the page's title

  let band = null; // the colored one that is being read
  const bandColor = (node) => BAND_BACKGROUNDS[Object.keys(BAND_BACKGROUNDS).find((name) => hasClass(node, name))];

  /** The numbers, people and accordions of the giving site; whether it was one of them. */
  function addSpecial(node) {
    const toggle =
      hasClass(node, 'accordion-item') &&
      getChildren(node).find((n) => isTag(n, 'a') && /^#accordion-panel/.test(attr(n, 'href') || ''));
    if (toggle) {
      addAccordionItem(node, toggle);
      return true;
    }
    const portrait = hasClass(node, 'pull-quote-inv') && readPortraitQuote(node);
    if (portrait) {
      addBlock('quote', portrait.quote);
      if (portrait.contact) addText(portrait.contact);
      return true;
    }
    if (!['media', 'card', 'grid-item', 'row'].some((name) => hasClass(node, name))) return false;
    const number = !hasClass(node, 'row') && readNumber(node);
    if (number) {
      addItem('stats', number, {});
      return true;
    }
    const contact = withPeople && (readContact(node) || readStaffRow(node) || readStudent(node));
    if (contact) {
      const block = last();
      if (block?.[0] === 'people' && block[1].items[0].style === contact.style) block[1].items.push(contact);
      else addBlock('people', { items: [contact] });
      return true;
    }
    return false;
  }
  // The row with the sidebar. What comes after it goes over the full width there.
  let sideRow = asRecord ? null : column;
  while (sideRow && !hasClass(sideRow, 'row')) sideRow = sideRow.parent;
  let isBelowSide = false; // until the first thing there
  function walk(node) {
    const outer = current;
    current = node;
    if (isBelowSide) blocks.push([FULL_WIDTH, {}]);
    isBelowSide = false;
    addNode(node);
    if (sideRow && node === sideRow) isBelowSide = blocks.length > 0;
    if (hasClass(node, 'row') && getChildren(node).some(isBesideText) && blocks.at(-2)?.[1].position) besidePhoto = last();
    current = outer;
  }

  function addNode(node) {
    if (node.type === 'text') {
      // Text that isn't in a paragraph
      if (node.data.trim()) addText(`<p>${escape(tidy(node.data))}</p>`);
      return;
    }
    const video = (isTag(node, 'iframe') || hasClass(node, 'video')) && readVideo(node);
    if (video) return void addBlock('video', video);
    const form = isTag(node, 'iframe') && readForm(node);
    if (form) return void addBlock('form-embed', form);
    if (node.type !== 'tag' || isHidden(node) || isHeadline(node) || [column, split].includes(node)) return;

    const profiles = withPeople && readProfiles(node);
    if (profiles) return addBlock('people', { items: profiles });
    if (hasClass(node, 'large-stats')) return addNumbers(node);
    if (node === banner) return; // see readBanner
    if (isCaptionedCard(node)) {
      const img = first(node, (n) => isTag(n, 'img'));
      if (rowOf(img)) return addImage(img, textOf(node));
    }
    const widget = hasClass(node, 'lwcw') && (attr(node, 'data-options') || '').match(/\bid=(\d+)/)?.[1];
    if (widget) return addEvents(widget);
    if (hasClass(node, 'social-grid')) return addSocialLinks(node);
    const spotlight = ['person-spotlight', 'person-spotlight-inv'].some((name) => hasClass(node, name)) && readSpotlight(node);
    if (spotlight) return addBlock('spotlight', spotlight);

    // Text on a photo, with buttons below it
    if (hasClass(node, 'jumbotron') && backgroundOf(node)) return addBand(node);
    if (hasClass(node, 'jumbotron') && bandColor(node)) return addBand(node, { background: bandColor(node) });
    if (hasClass(node, 'block') && bandColor(node) && node !== band) {
      const outer = band;
      band = node;
      const from = blocks.length;
      bandStart = from;
      getChildren(node).forEach(walk);
      for (const block of blocks.slice(from)) if (block[0] !== 'cta-band') block[2] ??= bandColor(node);
      bandStart = blocks.length;
      band = outer;
      return;
    }
    if (hasClass(node, 'dark-cta')) return addBand(node, { background: 'accent', size: 'large' });
    const isLead = (n) => hasClass(n, 'lead') && !!textOf(n) && textOf(n) === textOf(node);
    if (hasClass(node, 'lead') || (isTag(node, 'p') && first(node, isLead))) {
      const heading = first(node, isHeading);
      if (heading && textOf(heading) && textOf(heading) === textOf(node)) return walk(heading);
      addPhotosIn(node);
      addText(cardText(getChildren(node), '<p class="lead">'));
      return;
    }
    if (hasClass(node, 'carousel')) {
      addSlides(every(node, (n) => hasClass(n, 'carousel-item')));
      return;
    }
    if (hasClass(node, 'blockquote-footer')) {
      // Who said it: a name isn't a heading.
      addText(cardText(getChildren(node)).replace(/<(\/?)h3>/g, (_, end) => (end ? '</strong></p>' : '<p><strong>')));
      return;
    }
    if (addSpecial(node)) return;
    if (isTag(node, 'blockquote') || hasClass(node, 'quote-block')) return addQuote(node);

    if (isTag(node, 'a') && hasClass(node, 'btn')) {
      const button = readButton(node);
      if (button) addItem('buttons', button, { columns: gridColumns(gridItemOf(node)) });
      return;
    }
    // A photo with a link on a colored bar below it
    if (hasClass(node, 'site-pointer')) {
      const text = textOf(node);
      const img = first(node, (n) => isTag(n, 'img') && !!photo(n));
      const to = href(attr(node, 'href') || '') || MISSING_LINKS[text];
      if (text && img) {
        const level = blocks.some(([, { body }]) => body?.includes('<h2>')) ? 'h3' : 'h2';
        const item = { heading: { text, level }, ...(to && { url: to }), photo: photo(img) };
        return addItem('cards', item, { columns: gridColumns(gridItemOf(node)), style: 'tile' });
      }
    }
    // Each row can also be one of a table.
    const people = isTag(node, 'table') ? every(node, (n) => isTag(n, 'tr') && !isHidden(n)).map(readNamed) : [readNamed(node)];
    if (people.length && people.every(Boolean)) {
      people.forEach(({ item, size }) =>
        addItem('cards', item, { columns: '1', style: 'beside', photoShape: 'square', photoSize: size }),
      );
      return;
    }
    const beside = splitColumns(node);
    if (beside) return addItem('split-display', beside.item, { style: beside.style }, colorOf(node.parent));
    // A grid can have all its cards in one item, or a list.
    if (hasClass(node, 'grid-item') && ['card', 'media'].some((name) => every(node, (n) => hasClass(n, name)).length > 1)) {
      getChildren(node).forEach(walk);
      return;
    }
    if (hasClass(node, 'media') || hasClass(node, 'card') || hasClass(node, 'grid-item')) {
      const heading = first(
        node,
        (n) => !!textOf(n) && (isHeading(n) || hasClass(n, 'h4') || hasClass(n, 'card-title') || (isTag(n, 'p') && hasClass(n, 'h2'))),
      );
      const title = heading || (first(node, (n) => isTag(n, 'img')) && first(node, (n) => hasClass(n, 'card-text')) && linkLine(node));
      if (title) return addCard(node, title);
      // Only a photo and a button
      const box = hasClass(node, 'card') ? node : first(node, (n) => hasClass(n, 'card'));
      const picture = box && first(box, (n) => isTag(n, 'img') && !!photo(n));
      const words = box && every(box, (n) => isTag(n, 'a') && hasClass(n, 'btn')).map(textOf).join(' ');
      const button = picture && words === textOf(box) && cardButton(box);
      if (button) {
        addItem('cards', { photo: photo(picture), ...button }, { columns: '2' });
        boxed.set(last()[1].items.at(-1), isBesideOthers(box) ? gridColumns(node) : '1');
        return;
      }
      const linked = readLinkedCard(node);
      if (linked) {
        addItem('cards', linked.item, { columns: '2' });
        boxed.set(linked.item, linked.columns);
        return;
      }
    }
    // A colored band with a photo beside its text
    const picture = hasClass(node, 'bg-primary') && first(node, (n) => !!backgroundOf(n));
    if (picture) {
      const heading = first(node, isHeading);
      const subhead = first(node, (n) => isTag(n, 'p') && !!textOf(n));
      const links = every(node, (n) => isTag(n, 'a') && hasClass(n, 'btn'));
      const buttons = links.map(readButton).filter(Boolean);
      if (heading) {
        blocks.push([
          'cta-band',
          {
            headline: textOf(heading),
            ...(subhead && { subhead: textOf(subhead) }),
            photo: { url: backgroundOf(picture), alt: tidy(attr(picture, 'aria-label') || '') },
            photoPosition: 'beside',
            background: 'brand',
            buttons: buttons.slice(0, MAX_BAND_BUTTONS).map(({ label, url: to }) => ({ label, url: to })),
          },
        ]);
        links.filter(readButton).slice(MAX_BAND_BUTTONS).forEach(walk);
        return;
      }
    }
    if (isTag(node, 'figure')) {
      const img = first(node, (n) => isTag(n, 'img'));
      const caption = first(node, (n) => isTag(n, 'figcaption') && !isHidden(n));
      if (img) addImage(img, caption ? textOf(caption) : '');
      else addCredit(textOf(node));
      return;
    }
    const caption = captionIn(node);
    if (caption) return addImage(first(node, (n) => isTag(n, 'img')), textOf(caption));
    if (isTag(node, 'img')) return addImage(node);
    const columns = linkColumns(node) || linkGrid(node);
    if (columns) return addColumnList(columns);
    if (isTag(node, 'table')) {
      const cells = readCells(node);
      if (addDataTable(cells) || addLists(cells)) return;
    }
    const headed = isTag(node, 'table') && headedColumns(node);
    if (headed) return headed.flat().forEach((cell) => getChildren(cell).forEach(walk));
    if (isIndentedQuote(node)) return addIndentedQuote(node);
    if (isAuthorLine(node)) return addText(`<p><strong>${escape(textOf(node))}</strong></p>`);
    const look = headingLook(node);
    if (look && !first(node, isBlock)) {
      if (isParagraph(textOf(node))) return addText(paragraphs(getChildren(node), '<p class="lead">'));
      if (!isHeading(node)) return addText(`<${look}>${escape(textOf(node))}</${look}>`);
    }
    const line = isTag(node, 'p') && headingLine(node);
    if (line) {
      const rest = getChildren(node).filter((n) => n !== line);
      return addText(`<h2>${escape(textOf(line))}</h2>${paragraphs(rest)}`);
    }
    if (attr(node, 'id') === 'dd-container') return addMatchingGifts(node);
    if (isTag(node, 'ul', 'ol')) {
      const cards = every(node, (n) => hasClass(n, 'media'));
      if (cards.length) cards.forEach(walk);
      else addText(list(node));
      return;
    }
    if (isHeading(node)) {
      const text = headingText(node);
      const tag = Number(node.name[1]) === top ? 'h2' : 'h3';
      continues = false;
      addPhotosIn(node);
      if (text) addText(`<${tag}>${text}</${tag}>`);
      return;
    }

    // A paragraph that looks like a heading, and introduces what is below it
    const size = isTag(node, 'p') && !!textOf(node) && ['h1', 'h2', 'h3', 'h4', 'h5'].find((name) => hasClass(node, name));
    if (size && (size < 'h4' || introduces(node, size))) {
      // Those that look the same have the same level.
      const tag = (levelOfLook[size] ??= blocks.some(([, { body }]) => body?.includes('<h2>')) ? 'h3' : 'h2');
      return addText(`<${tag}>${headingText(node)}</${tag}>`);
    }

    // Boxes hold other things, or are used as paragraphs.
    const isBox = (n) =>
      isTag(n, 'div', 'p', 'ul', 'ol', 'figure', 'blockquote', 'section', 'img', 'iframe', 'table') || isHeading(n) ||
      (isTag(n, 'a') && hasClass(n, 'btn'));
    const isLine = (n, tag = 'div') =>
      isTag(n, tag) && !attr(n, 'class') && !isHidden(n) && !first(n, isBox) && !!textOf(n) && textOf(n).length <= MAX_LINE;
    if (first(node, isBox)) {
      let loose = [];
      const flush = () => {
        addText(paragraphs(loose));
        loose = [];
      };
      let hasLines = false; // whether `loose` is made of lines that are a <div> each
      for (const child of getChildren(node)) {
        // Such lines look like one paragraph, together with a short <p> right after them.
        if (isLine(child) || (hasLines && isLine(child, 'p'))) {
          if (!hasLines) flush();
          loose.push(...getChildren(child), LINE_BREAK);
          hasLines = isTag(child, 'div');
          if (!hasLines) flush();
          continue;
        }
        if (hasLines && (child.type === 'tag' || child.data?.trim())) {
          flush();
          hasLines = false;
        }
        if (isBox(child) || (child.type === 'tag' && first(child, isBox))) {
          flush();
          walk(child);
        } else loose.push(child);
      }
      flush();
      return;
    }
    addText(paragraphs(isTag(node, 'p', 'div', 'span') ? getChildren(node) : [node]));
  }

  /** The text of a heading with its links, in one line. */
  function headingText(node) {
    return paragraphs(getChildren(node)).replace(/<br>|<\/p><p>/g, ' ').replace(/<\/?p>/g, '').replace(/<\/?(strong|em)>/g, '');
  }

  /** Whether a paragraph with larger text is the heading of what follows, and not an author, a quote or a sentence. */
  function introduces(node, size) {
    const text = textOf(node);
    const next = DomUtils.nextElementSibling(node);
    const isShort = text.length <= MAX_LINE || (text.endsWith('?') && text.length <= MAX_QUESTION);
    // "Ann Lee '19" is who wrote it.
    return isShort && !/^(by\s|["“‘—–-])|[.,:;]$|['’]\d\d$/i.test(text) && !!next && !!textOf(next) && !hasClass(next, size);
  }

  /** Whether something is a heading, or looks like one, that only says who wrote the text: "By Ann Lee '19". */
  function isAuthorLine(node) {
    const isLarge = isHeading(node) || (isTag(node, 'p') && ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].some((name) => hasClass(node, name)));
    return isLarge && textOf(node).length <= MAX_LINE && /^[Bb]y:?\s+\p{Lu}[^:!?]*\s\p{L}/u.test(textOf(node)) && !first(node, (n) => isTag(n, 'a', 'img'));
  }

  /** The heading that something is, or looks like: 'h2', 'h3' or null. */
  function headingLook(node) {
    if (isHeading(node)) return Number(node.name[1]) > top ? 'h3' : 'h2';
    if (!isTag(node, 'p', 'div') || !textOf(node)) return null;
    if (['h2', 'h3'].some((name) => hasClass(node, name))) return 'h2';
    // So are the parts of a profile, such as "Courses".
    if (profile && hasClass(node, 'h5')) return 'h2';
    return null;
  }

  /** The first line of a paragraph, if it was made to look like a heading: large, bold, and with a line break after it. */
  function headingLine(node) {
    const line = getChildren(node).find((n) => textOf(n) || n.data?.trim());
    const isLarge = /font-size:\s*[23]\dpx/.test((line && attr(line, 'style')) || '');
    const bold = isLarge && first(line, (n) => isTag(n, 'strong') && textOf(n) === textOf(line));
    return bold && first(line, (n) => isTag(n, 'br')) ? line : null;
  }

  /** A story with its photo beside it, which is a background there. Its heading and button lead to the same place. */
  function readSpotlight(node) {
    const heading = first(node, (n) => isHeading(n) && !!textOf(n));
    const picture = first(node, (n) => !!backgroundOf(n));
    const button = first(node, (n) => isTag(n, 'a') && hasClass(n, 'btn'));
    if (!heading || !picture) return null;
    const link = button && readButton(button);
    const text = cardText(getChildren(heading.parent).filter((n) => n !== heading && n !== button));
    const headingLink = first(heading, (n) => isTag(n, 'a'));
    const to = link?.url || (headingLink && href(attr(headingLink, 'href') || ''));
    const isColored = !!first(node, (n) => hasClass(n, 'bg-primary'));
    return {
      heading: { text: textOf(heading), level: 'h2' },
      photo: { url: backgroundOf(picture), alt: '' },
      ...(text && { text }),
      // "Read More" says nothing by itself.
      ...(link && { buttonLabel: GENERIC_LINK.test(link.label) ? 'Read the story' : link.label }),
      ...(to && { url: to }),
      photoPosition: isBefore(picture, heading) ? 'left' : 'right',
      color: isColored ? 'brand' : 'white',
    };
  }

  /** Links to social media, which are pictures there, by the name that is in their class. */
  function addSocialLinks(node) {
    const links = every(node, (n) => isTag(n, 'a') && !!attr(n, 'href')).map((n) => {
      const name = Object.keys(SOCIAL).find((site) => hasClass(n, site));
      return name && `<li><p><a href="${escape(attr(n, 'href'))}">${SOCIAL[name]}</a></p></li>`;
    });
    if (links.some(Boolean)) addText(`<ul class="list-none list-columns-3">${links.filter(Boolean).join('')}</ul>`);
    continues = false; // a list below it is another one
  }

  /** The search for companies that match gifts needs a script of another site, so only its links are left. */
  function addMatchingGifts(node) {
    const img = first(node, (n) => isTag(n, 'img'));
    if (img) DomUtils.replaceElement(img, textNode('Double the Donation'));
    addText(paragraphs(getChildren(node)));
  }

  /** The form of another service in a frame, or null. */
  function readForm(node) {
    const src = attr(node, 'data-src') || attr(node, 'src') || '';
    try {
      const { protocol, hostname, href: to } = new URL(src, url);
      if (protocol !== 'https:' || !FORM_HOST.test(hostname)) return null;
      return { title, url: to, size: 'tall' };
    } catch {
      return null;
    }
  }

  /** A link that looks like a button; null without a label or address. */
  function readButton(node) {
    const label = textOf(node);
    const to = href(attr(node, 'href') || '');
    const style = ['secondary', 'tertiary'].find((name) => hasClass(node, `btn-${name}`)) || 'primary';
    return label && to ? { label, url: to, style } : null;
  }

  /** What is beside the photo of a split display. */
  function readSplit() {
    if (!split) return null;
    const video = first(split, (n) => isTag(n, 'source') && !!attr(n, 'src'));
    return {
      text: every(split, (n) => isTag(n, 'p') && !first(n, (a) => hasClass(a, 'btn')))
        .map((n) => paragraphs(getChildren(n)))
        .join(''),
      links: every(split, (n) => isTag(n, 'a') && hasClass(n, 'btn')).map(readButton).filter(Boolean),
      ...(video && { videoUrl: attr(video, 'src') }),
    };
  }

  /** Who made the picture above: its caption, unless it has one. */
  function addCredit(text) {
    const block = last();
    if (!text) return;
    if (block?.[0] === 'image' && !block[1].caption) block[1].caption = text.replace(/^\|\s*/, '');
    else addText(`<p>${escape(text)}</p>`);
  }

  /**
   * The photo at the top of the page, which is outside of its main content.
   * It is a background there, so it has no alt text. Of a video next to the
   * headline, it is a frame.
   */
  function readBanner() {
    const box = split || first(doc, (n) => hasClass(n, 'jumbotron-video'));
    const video = box && first(box, (n) => isTag(n, 'source'));
    const id = video && attr(video, 'src')?.match(/^https:\/\/stream\.mux\.com\/(\w+)\//)?.[1];
    if (id) {
      const text = banner && textOf(every(banner, (n) => isTag(n, 'p') && !first(n, (a) => hasClass(a, 'btn'))));
      const link = banner && first(banner, (n) => isTag(n, 'a') && hasClass(n, 'btn'));
      const button = link && readButton(link);
      return {
        photo: { url: `https://image.mux.com/${id}/thumbnail.jpg?width=1920&time=1`, alt: '' },
        isFrame: true,
        ...(text && {
          centered: {
            subhead: text,
            ...(button && { buttonText: button.label, buttonUrl: button.url }),
            videoUrl: attr(video, 'src'),
          },
        }),
      };
    }

    const img = split && first(split, (n) => isTag(n, 'img') && !!attr(n, 'src'));
    if (img) return { photo: { url: new URL(attr(img, 'src'), url).href, alt: attr(img, 'alt') || '' } };

    const hero = first(doc, (n) => hasClass(n, 'hero') && (hasClass(n, 'jumbotron') || !!backgroundOf(n)));
    const src = hero && backgroundOf(hero);
    if (!src) return null;
    const note = first(hero, (n) => hasClass(n, 'caption'));
    const caption = note && cardText(getChildren(note));
    const focus = heroFocus();
    return { photo: { url: src, alt: '' }, ...(caption && { caption }), ...(focus && { focus }) };
  }

  function readSectionBanner() {
    if (departmentBox) {
      const name = departmentTitle(departmentBox);
      const kicker = first(departmentBox, (n) => hasClass(n, 'body-medium') && !!textOf(n));
      const photo = backgroundOf(departmentBox);
      return name
        ? {
            style: 'department',
            ...(kicker && { kicker: textOf(kicker) }),
            title: textOf(name),
            ...(photo && { photo: { url: photo, alt: '' } }),
            departmentMenu: true,
            showBelow: true, // all pages of a department have it
            links: [],
          }
        : null;
    }
    if (!sectionBox) return null;
    const title = sectionTitle(sectionBox);
    const links = every(sectionBox, (n) => isTag(n, 'a') && !!attr(n, 'href') && !isIn(n, title));
    const platformOf = (link) => {
      const host = attr(link, 'href').match(/^https?:\/\/(?:www\.)?([^/]+)/)?.[1];
      return first(link, (n) => isTag(n, 'img', 'i')) ? PLATFORM_HOSTS[host] : undefined;
    };
    const text = every(sectionBox, (n) => isTag(n, 'p') && !first(n, (a) => isTag(a, 'a')) && n !== title)
      .map(textOf)
      .filter(Boolean)
      .join('\n');
    const photo = backgroundOf(sectionBox);
    return {
      title: textOf(title),
      ...(text && { text }),
      ...(photo && { photo: { url: photo, alt: '' } }),
      socialLinks: links
        .filter(platformOf)
        .map((link) => ({ platform: platformOf(link), url: attr(link, 'href') })),
      links: links
        .filter((link) => !platformOf(link) && !!textOf(link))
        .flatMap((link) => {
          const label = textOf(link);
          const at = attr(link, 'href');
          const to = at.startsWith('#') ? headingAt(at.slice(1), label) : href(at);
          if (!to) return [];
          if (!at.startsWith('#')) return [{ label, url: to }];
          return [{ ...(to !== label && { label }), url: { toHeading: to } }];
        }),
    };
  }

  /**
   * The text of the heading that a link in the banner leads to: one with the same text, as
   * some links there lead to the wrong place, or else the next one after that place.
   */
  function headingAt(id, label) {
    if (main && first(main, (n) => isHeading(n) && textOf(n) === label)) return label;
    const nodes = every(doc, () => true);
    const start = nodes.findIndex((n) => attr(n, 'id') === id || (isTag(n, 'a') && attr(n, 'name') === id));
    const heading = start < 0 ? null : nodes.slice(start).find((n) => isHeading(n) && !!textOf(n));
    return heading && textOf(heading);
  }

  /** Which part of the photo shows, when the page has CSS of its own for that. */
  function heroFocus() {
    const css = findAll((n) => n.type === 'style', getChildren(doc)).map((n) => textContent(n)).join('\n');
    const [last] = [...css.matchAll(/\.hero\s*\{[^}]*background-position:\s*\S+\s+(\d+)%/g)].slice(-1);
    if (!last) return null;
    const at = Number(last[1]);
    return at < 35 ? 'top' : at < 65 ? 'center' : 'bottom';
  }

  // --- Stories -------------------------------------------------------------

  const storyBody = first(main, (n) => attr(n, 'id') === 'storyBody');
  const storyTitle = storyBody && first(main, (n) => hasClass(n, 'media-heading'));
  // The headline of a profile only becomes the person's name by script, and some
  // pages have a picture for a headline.
  const named = (main && first(main, (n) => hasClass(n, 'profile-name'))) || headline;
  const tab = first(doc, (n) => isTag(n, 'title'));
  let title = (named && textOf(named)) || (name && textOf(name)) || (tab ? textOf(tab).split(' - ')[0] : '');
  // Some pages change their headline by script.
  if (named && named === headline && attr(named, 'id') === 'page-title') {
    title = html.match(/\$\("#page-title"\)\.html\("([^"<]+)"\)/)?.[1] || title;
  }
  let story = null;

  if (storyTitle) {
    title = textOf(storyTitle);
    const picture = first(main, (n) => isTag(n, 'figure') && !isHidden(n));
    if (picture && first(picture, (n) => isTag(n, 'img'))) {
      walk(picture);
      // The live site's script shows the caption, if the story is set to have one: its
      // own, or else the one in the page, which is that of the photo.
      const captions = [first(main, (n) => attr(n, 'id') === 'altCaption'), first(picture, isCaption)];
      const caption = /\bvar imgCaption = 'yes'/.test(html) && captions.map((n) => n && textOf(n)).find(Boolean);
      if (caption && last()?.[0] === 'image') last()[1].caption = caption;
    }

    // The credit is the first line of the story.
    const credit = first(
      storyBody,
      (n) =>
        isTag(n, 'p', 'figure', 'span') &&
        textOf(n).length < 160 &&
        /\b(illustration|image|photos?) (by|courtesy)\b/i.test(textOf(n)),
    );
    if (credit && textOf(storyBody).startsWith(textOf(credit))) {
      addCredit(textOf(credit));
      DomUtils.removeElement(credit);
    }
    // Where the live site's script puts the photo: "thumb" is for lists only, and it takes
    // out a photo that the text has too.
    const place = html.match(/\bvar pos = '(\w*)'/)?.[1];
    const inText = (src) => every(storyBody, (n) => isTag(n, 'img')).some((n) => photo(n)?.url === src);
    const positionOf = (src) => (place === 'thumb' || inText(src) ? 'none' : place === 'inset' ? 'right' : 'top');
    const line = (name) => first(main, (n) => hasClass(n, name) && !!textOf(n));
    const author = line('story-author');
    const date = line('story-date');
    if (asRecord) {
      const image = last()?.[0] === 'image' ? blocks.pop()[1] : {};
      const text = (name) => {
        const node = first(main, (n) => hasClass(n, name) && !isIn(n, storyBody));
        return node ? textOf(node) : '';
      };
      story = {
        ...image,
        ...(image.photo && { photoPosition: positionOf(image.photo.url) }),
        author: author ? textOf(author) : '',
        date: date ? textOf(date) : '',
        summary: text('story-summary'),
        subhead: text('lead'),
      };
    }
    if (author && !asRecord) addText(`<p>${escape(textOf(author))}</p>`);
    getChildren(storyBody).length && walk(storyBody);
    if (date && !asRecord) addText(`<p>${escape(textOf(date))}</p>`);
  } else {
    const person = main && first(main, (n) => hasClass(n, 'full-profile'));
    const contact = asRecord && main && first(main, (n) => hasClass(n, 'faculty') && hasClass(n, 'contact'));
    if (contact) {
      // The profiles of faculty have a row with their photo, name and job above the text.
      let row = contact;
      while (row.parent !== main && !hasClass(row, 'row')) row = row.parent;
      const name = first(row, (n) => hasClass(n, 'media-heading'));
      const job = first(row, (n) => hasClass(n, 'h4') && !!textOf(n));
      const img = first(row, (n) => isTag(n, 'img') && !!photo(n));
      const email = first(row, (n) => isTag(n, 'a') && /^mailto:/i.test(attr(n, 'href') || ''));
      const phonebookId = (attr(contact, 'id') || '').replace(/^personContact/, '');
      if (name) title = textOf(name);
      profile = {
        ...(img && { photo: { ...photo(img), alt: photo(img).alt || title } }),
        ...(job && { jobTitle: textOf(job) }),
        ...(email && { email: href(attr(email, 'href')).replace(/^mailto:/i, '') }),
        ...(phonebookId && { phonebookId }),
        // Such as a CV
        links: every(row, (n) => isTag(n, 'a') && n !== email && !!textOf(n)).flatMap((n) => {
          const to = href(attr(n, 'href'));
          return /^(https?:|\/)/.test(to || '') ? [{ label: textOf(n), url: to }] : [];
        }),
      };
      DomUtils.removeElement(row);
    } else if (person) {
      const parts = getChildren(person).filter((n) => n.type === 'tag');
      const hasPhoto = (n) => !!first(n, (img) => isTag(img, 'img') && !!photo(img));
      const picture =
        first(person, (n) => isTag(n, 'figure') && hasPhoto(n)) ||
        parts.find((n) => hasClass(n, 'pull-left') && !textOf(n) && hasPhoto(n));
      // Their job is the line above the text.
      const job = parts.find((n) => isTag(n, 'div') && hasClass(n, 'h4') && !!textOf(n));
      const img = picture && first(picture, (n) => isTag(n, 'img'));
      profile = { ...(img && { photo: { ...photo(img), alt: photo(img).alt || title } }), ...(job && { jobTitle: textOf(job) }) };
      if (asRecord) [picture, job].filter(Boolean).forEach((n) => DomUtils.removeElement(n));
    }
    getChildren(main).forEach(walk);
    if (last()?.[0] === FULL_WIDTH) blocks.pop();
  }

  styleCards();
  const department = readDepartment(doc, href, { list, paragraphs });
  return { title, banner: readBanner(), split: readSplit(), blocks: joinPhotos(blocks).filter(([type, { body }]) => type !== 'rich-text-section' || body), nav: readNav(column, url, { href, readButton, cardButton, cardText, photo }), breadcrumbs: hasBreadcrumbs, department, story, profile, section: readSectionBanner() };
}

/** The column beside the content. Some pages of departments have it inside of it. */
function sideColumn(doc) {
  const aside = first(doc, (n) => isTag(n, 'aside'));
  return aside || first(doc, (n) => isTag(n, 'nav') && hasClass(n, 'sidebar'))?.parent || null;
}

/**
 * What the column beside the content has.
 * @returns {{ links: Object[], side: [string, Object][], shown: boolean }} links:
 *   the section menu, as { label, url, links? }; side: the blocks below it; shown:
 *   whether the page has such a column at all
 */
function readNav(column, url, { href, readButton, cardButton, cardText, photo }) {
  if (!column) return { root: null, links: [], side: [], shown: false };
  // The open page isn't a link there, and for a story that is the page above it.
  const self = new URL('.', url).href;

  /** The links of a list, each with those of the list inside it. */
  const linksIn = (list) =>
    getChildren(list)
      .filter((li) => isTag(li, 'li') && !hasClass(li, 'd-md-none'))
      .flatMap((li) => {
        const own = getChildren(li).filter((n) => !isTag(n, 'ul', 'ol'));
        const link = findOne((n) => isTag(n, 'a'), own, true);
        const label = textOf(link || own);
        if (!label) return [];
        const links = getChildren(li).filter((n) => isTag(n, 'ul')).flatMap(linksIn);
        const to = href(link ? attr(link, 'href') : self);
        return to ? [{ label, url: to, ...(links.length && { links }) }] : [];
      });

  const nav = first(column, (n) => isTag(n, 'nav'));
  const menu = nav && first(nav, (n) => isTag(n, 'ul'));
  // The page that the menu is of. The live site has one for each part of a section.
  const top = nav && first(nav, (n) => isTag(n, 'a') && hasClass(n, 'desktop-title') && !!attr(n, 'href'));
  return {
    root: top ? href(attr(top, 'href')) : null,
    links: menu ? linksIn(menu) : [],
    side: getChildren(column).flatMap(sideBlocks).reduce(joinAlike, []),
    shown: true,
  };

  /** Buttons below each other are one block, and so are a heading and its text. */
  function joinAlike(side, block) {
    const above = side.at(-1);
    if (block[0] === 'rich-text-section' && above?.[0] === block[0]) {
      return [...side.slice(0, -1), [block[0], { body: above[1].body + block[1].body }]];
    }
    if (block[0] !== 'buttons' || above?.[0] !== 'buttons') return [...side, block];
    return [...side.slice(0, -1), ['buttons', { ...above[1], items: [...above[1].items, ...block[1].items] }]];
  }

  function sideBlocks(node) {
    if (node.type !== 'tag' || node.name === 'nav' || isHidden(node)) return [];
    if (isTag(node, 'a') && hasClass(node, 'btn')) {
      const button = readButton(node);
      return button ? [['buttons', { items: [button], columns: '1' }]] : [];
    }
    if (isTag(node, 'h2', 'h3')) {
      return [['rich-text-section', { body: `<h2>${escape(textOf(node))}</h2>` }]];
    }
    if (hasClass(node, 'related-links')) {
      const title = first(node, (n) => hasClass(n, 'related-links-header'));
      // That block has links only, so a list with more text than that is a box with text.
      const isMore = (li) => textOf(li) !== every(li, (n) => isTag(n, 'a')).map(textOf).join(' ');
      const list = first(node, (n) => isTag(n, 'ul') && !first(n, (child) => isTag(child, 'ul')));
      const rows = list ? every(list, (n) => isTag(n, 'li') && !!textOf(n)) : [];
      if (rows.some((li) => isMore(li) && !!first(li, (n) => isTag(n, 'a')))) {
        return [['side-card', { title: textOf(title), body: cardText([list]) }]];
      }
      const links = every(node, (n) => isTag(n, 'a')).map((a) => ({
        label: textOf(a),
        url: href(attr(a, 'href')),
      }));
      return links.length ? [['related-links', { title: textOf(title), links }]] : [];
    }
    if (hasClass(node, 'card') && !first(node, (n) => isTag(n, 'iframe'))) return sideCard(node);
    const teasers = every(node, (n) => hasClass(n, 'media-body')).flatMap((body) => {
      const link = first(body, (n) => isTag(n, 'a') && !!textOf(n));
      const to = link && href(attr(link, 'href'));
      const img = first(body.parent, (n) => isTag(n, 'img') && !!photo(n));
      const text = cardText(every(body, (n) => isTag(n, 'p') && !!textOf(n)));
      const heading = link && { text: textOf(link), level: 'h3' };
      return to ? [{ heading, url: to, ...(img && { photo: photo(img) }), ...(text && { text }) }] : [];
    });
    if (teasers.length <= MAX_CARDS && teasers.some((item) => item.photo)) {
      return [['cards', { columns: '1', style: 'framed', items: teasers }]];
    }
    const stories = every(node, (n) => hasClass(n, 'media-body')).flatMap((body) => {
      const link = first(body, (n) => isTag(n, 'a') && !!textOf(n));
      const to = link && href(attr(link, 'href'));
      const text = every(body, (n) => isTag(n, 'p') && !!textOf(n)).map(textOf).join(' ');
      if (!to) return [];
      return [`<p><a href="${escape(to)}">${escape(textOf(link))}</a>${text && `<br>${escape(text)}`}</p>`];
    });
    if (stories.length) return [['rich-text-section', { body: stories.join('') }]];
    const video = readVideo(node);
    return video ? [['video', video]] : [];
  }

  /** A box with a title, a photo, text and buttons, some of which it can be without. */
  function sideCard(node) {
    const header = first(node, (n) => hasClass(n, 'card-header'));
    const text = first(node, (n) => hasClass(n, 'card-text'));
    const img = first(node, (n) => isTag(n, 'img') && !isIn(n, text) && !!photo(n));
    const button = !(text && first(text, (n) => hasClass(n, 'btn'))) && cardButton(node);
    const buttons = every(node, (n) => isTag(n, 'a') && hasClass(n, 'btn') && !isIn(n, text))
      .map(readButton)
      .filter(Boolean);
    const body = text ? cardText(getChildren(text)) : '';
    // The box has one button here, so several are links; one that only says "email" shows the address.
    const links = buttons.map(({ label, url: to }) => {
      const shown = to.startsWith('mailto:') && /^e-?mail$/i.test(label) ? to.slice('mailto:'.length) : label;
      return `<p><a href="${escape(to)}">${escape(shown)}</a></p>`;
    });
    if (body || (img && button)) {
      const all = body + links.join('');
      return [['side-card', { ...(header && { title: textOf(header) }), ...(img && { photo: photo(img) }), ...(all && { body: all }), ...button }]];
    }
    return [
      ...(img ? [['image', { photo: photo(img) }]] : []),
      ...(button ? [['buttons', { items: [{ label: button.buttonLabel, url: button.url, style: button.buttonStyle }], columns: '1' }]] : []),
      ...(buttons.length ? [['buttons', { items: buttons, columns: '1' }]] : []),
    ];
  }
}

/** The fields of a video on YouTube or Vimeo, from its iframe or what is around that; null for none. */
function readVideo(node) {
  const frame = isTag(node, 'iframe') ? node : first(node, (n) => isTag(n, 'iframe'));
  const src = frame && (attr(frame, 'data-src') || attr(frame, 'src') || '');
  const id = src && src.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/)?.[1];
  const [, vimeo] = (src && src.match(/player\.vimeo\.com\/video\/(\d+)/)) || [];
  const hash = vimeo && src.match(/[?&;]h=([\da-f]+)/)?.[1]; // an unlisted one needs it
  if (!id && !vimeo) return null;
  const caption = first(node, (n) => hasClass(n, 'video-caption'));
  return {
    url: id ? `https://www.youtube.com/watch?v=${id}` : `https://vimeo.com/${vimeo}${hash ? `/${hash}` : ''}`,
    title: tidy(attr(frame, 'title') || ''),
    ...(caption && { caption: textOf(caption) }),
  };
}

/**
 * Where a link leads that first opens a dialog about leaving the site: to the
 * page behind that dialog. Any other address stays as it is.
 */
function leavingTo(doc, address) {
  const opener = address.match(/^javascript:\s*(\w+)\(/)?.[1];
  const script =
    opener && first(doc, (n) => n.type === 'script' && textContent(n).includes(`function ${opener}(`));
  const code = script && textContent(script).split(`function ${opener}(`)[1];
  const id = opener ? code?.match(/#([\w-]+)['"]\s*\)\s*\.modal\(/)?.[1] : address.match(/^#([\w-]+)$/)?.[1];
  const dialog = id && first(doc, (n) => attr(n, 'id') === id && hasClass(n, 'modal'));
  const link = dialog && first(dialog, (n) => isTag(n, 'a') && /^https?:/.test(attr(n, 'href') || ''));
  return link ? attr(link, 'href') : address;
}

/** The links beside the logo that every department has; the layout has them here */
const SHARED_LINKS = /^\/(services|schools-and-centers)\/?$/;

/**
 * What the site of a department has around each of its pages.
 * @returns {{ name: string, url: string, logo?: string, menu: { label: string, url: string,
 *   showBelow: boolean, links?: Object[] }[], links: { label: string, url: string }[],
 *   footer: Object }|null} null for a page with the main
 *   header. `logo`: the name of the one it shows. `links`: its own ones beside the logo. `footer`: as on a page, without `department`
 */
function readDepartment(doc, href, { list, paragraphs }) {
  // A school has its logo there, a character of an icon font, with the name for screen readers.
  const lockup = first(doc, (n) => hasClass(n, 'lockup-container'));
  const logo = lockup && first(lockup, (n) => hasClass(n, 'fa-kit-duotone'));
  const name = first(doc, (n) => isTag(n, 'a') && hasClass(n, 'nameText')) || (logo && first(lockup, (n) => isTag(n, 'a')));
  if (!name) return null;

  const items = every(doc, (n) => isTag(n, 'li') && /^toplink\d+$/.test(attr(n, 'id') || ''));
  const menu = items.flatMap((item) => {
    const link = first(item, (n) => isTag(n, 'a'));
    const url = link && href(attr(link, 'href') || '');
    every(item, (n) => hasClass(n, 'sr-only')).forEach((n) => DomUtils.removeElement(n));
    const below = every(item, (n) => hasClass(n, 'dropdown-item'))
      .map((n) => ({ label: textOf(n), url: href(attr(n, 'href') || '') }))
      .filter((below) => below.label && below.url);
    return url ? [{ label: textOf(link), url, showBelow: below.length > 0, ...(below.length && { links: below }) }] : [];
  });

  const utility = first(doc, (n) => isTag(n, 'ul') && hasClass(n, 'nav-link-list'));
  const links = (utility ? getChildren(utility) : [])
    .filter((item) => hasClass(item, 'nav-item') && !hasClass(item, 'dropdown'))
    .map((item) => first(item, (n) => isTag(n, 'a')))
    .filter((link) => link && !SHARED_LINKS.test((attr(link, 'href') || '').trim()))
    .map((link) => ({ label: textOf(link), url: href(attr(link, 'href')) }))
    .filter(({ label, url }) => label && url);

  const footer = first(doc, (n) => isTag(n, 'footer'));
  const row = footer && first(footer, (n) => hasClass(n, 'row'));
  const [main, ...others] = row ? getChildren(row).filter((n) => isTag(n, 'div')) : [];
  const isTitle = (n) => hasClass(n, 'h6');
  const titleIn = (n) => first(n, isTitle);
  return {
    name: (logo ? tidy(textContent(name)) : textOf(name)).replace(/ homepage$/i, ''),
    url: href(attr(name, 'href')),
    ...(logo && { logo: attr(logo, 'class').match(/(?:^|\s)fa-(?!kit-duotone)([\w-]+)/)[1] }),
    menu,
    links,
    footer: main
      ? {
          FooterHeading: titleIn(main) ? textOf(titleIn(main)) : '',
          Address: every(main, (n) => isTag(n, 'p') || (isTag(n, 'div') && !first(n, isBlock)))
            .map((n) => paragraphs(getChildren(n)))
            .join(''),
          SocialLinks: every(main, (n) => isTag(n, 'a') && hasClass(n.parent, 'list-inline-item')).map(
            (n) => ({ platform: attr(n, 'aria-label')?.replace('x-twitter', 'x'), url: attr(n, 'href') }),
          ),
          Columns: others.map((column) => {
            const heading = titleIn(column);
            const lists = () => every(column, (n) => isTag(n, 'ul')).slice(0, 1).map(list).join('');
            if (!heading) return { heading: '', links: lists() };
            const place = first(heading, (n) => isTag(n, 'a') && /\/map\//.test(attr(n, 'href')));
            const map = place ? `<ul><li><p><a href="${escape(href(attr(place, 'href')))}">Map</a></p></li></ul>` : '';
            const text = textOf(heading);
            DomUtils.removeElement(heading);
            return { heading: text, links: (map + lists()).replace('</ul><ul>', '') };
          }).filter(({ heading, links }) => heading || links),
        }
      : {},
  };
}
