// server/src/scu/convert.js
// Turns a page of the live scu.edu into the blocks of a page here. It knows the
// patterns that the section pages and stories there are built from; whatever it
// doesn't know becomes text and images, in order, so that nothing gets lost.

import { parseDocument, DomUtils } from 'htmlparser2';

const { findOne, findAll, getChildren, getAttributeValue: attr, textContent } = DomUtils;

const INLINE = { strong: 'strong', b: 'strong', em: 'em', i: 'em', a: 'a' };
const MAX_CARDS = 12;
const MAX_CAPTION = 250;
const MAX_SUBHEAD = 250;
const MAX_BAND_BUTTONS = 3;
const MAX_LIST_COLUMNS = 3;
const MAX_ICON = 64; // pixels
const SLIDE_NAME = /^\s*([^:]{1,80}?)\s*:/;
const MAX_ROWS = 6; // of a split display
const MAX_STATS = 3;
const MAX_STAT = { number: 12, label: 120 };

/** What the live site's background colors are called here */
const BACKGROUNDS = {
  'bg-agave-dark': 'accent',
  'bg-slate-dark': 'dark',
  'bg-primary': 'brand',
  'bg-light': 'light',
};

/** Links that have no address on the live site, by their text, and where they were meant to go */
const MISSING_LINKS = { 'Upcoming Events': 'https://events.scu.edu/' };

// For the other readers of live pages too (policies.js)
export const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const tidy = (text) => text.replace(/\s+/g, ' ').trim();
export const textOf = (node) => tidy(textContent(node));
export const hasClass = (node, name) => (attr(node, 'class') || '').split(/\s+/).includes(name);
export const isTag = (node, ...names) => node.type === 'tag' && names.includes(node.name);
export const isHeading = (node) => node.type === 'tag' && /^h[1-6]$/.test(node.name);
const isBlock = (node) => isTag(node, 'p', 'div', 'ul', 'ol') || isHeading(node);
export const first = (node, test) => findOne(test, getChildren(node), true);
/** All the text nodes inside a node; findAll only finds tags. */
const textNodes = (node) =>
  getChildren(node).flatMap((n) => (n.type === 'text' ? [n] : textNodes(n)));
export const every = (node, test) => findAll(test, getChildren(node));

/** Things visitors don't see, or that only work with the live site's scripts. */
const isHidden = (node) =>
  ['script', 'style', 'comment', 'directive'].includes(node.type) ||
  isTag(node, 'button', 'hr', 'iframe', 'nav', 'video') ||
  (node.type === 'tag' &&
    (hasClass(node, 'd-none') ||
      hasClass(node, 'sr-only') ||
      hasClass(node, 'modal') ||
      /display:\s*none/.test(attr(node, 'style') || '') ||
      ['debug', 'altCaption', 'fulltextID', 'transbox'].includes(attr(node, 'id'))));

/**
 * @param {string} html - A page of the live site
 * @param {string} url  - Its address
 * @param {(url: string) => string} linkTo - The address to use here for a link
 *   on the live site
 * @param {{ asRecord?: boolean }} [options] - Leaves the photo, author and date of
 *   a story out of the blocks, for a story that has fields for them
 * @returns {{ title: string, banner: Object|null, split: Object|null, blocks: [string, Object][],
 *   nav: Object, breadcrumbs: boolean, department: Object|null, story: Object|null }} The title, the photo
 *   behind it as { photo, caption?, focus?, isFrame? }, the blocks as [type, fields] with
 *   each image as `photo: { url, alt }` and the row's background third if it has one, and what is in the column beside them.
 *   `split`: the text, links and videoUrl of a headline that has them beside its photo.
 *   `department`: see readDepartment. `story`: { photo?, caption?, author, date }
 */
export function convertPage(html, url, linkTo, { asRecord = false } = {}) {
  const doc = parseDocument(html);
  const main = first(doc, (n) => isTag(n, 'main'));
  // On the site of a department it is in the main content.
  const headline = first(doc, (n) => isTag(n, 'h1'));
  // Below a photo with the headline, some pages have it again for screen readers.
  const isHeadline = (n) => n === headline || (isTag(n, 'h1') && !!headline && textOf(n) === textOf(headline));
  const column = sideColumn(doc);
  // That headline and its text beside a photo or video
  const split =
    headline && first(doc, (n) => hasClass(n, 'sdj') && !!first(n, (h) => h === headline));
  const href = (value) => {
    const address = leavingTo(doc, value.trim().replace(/['"]+$/, ''));
    if (!address || /^javascript:/i.test(address)) return null;
    try {
      return linkTo(new URL(address, url).href);
    } catch {
      return null; // "http://" and the like
    }
  };

  // --- Rich text -----------------------------------------------------------

  /** Inline content, as the paragraphs that its line breaks split it into. */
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
    return `${before}<${tag}${link ? ` href="${escape(link)}"` : ''}>${text}</${tag}>${after}`;
  }

  const paragraphs = (nodes, open = '<p>') =>
    inline(nodes)
      .map((line) => tidy(line))
      .filter((line) => line.replace(/<[^>]*>/g, '').trim())
      .map((line) => `${open}${line}</p>`)
      .join('');

  /** A list, with lists that lie between its items moved into the item above. */
  function list(node) {
    const items = [];
    const walk = (children) => {
      for (const child of children) {
        if (isTag(child, 'li')) {
          const nested = getChildren(child).filter((n) => isTag(n, 'ul', 'ol'));
          const own = getChildren(child).filter((n) => !nested.includes(n));
          const text = paragraphs(own.flatMap((n) => (isTag(n, 'p') ? getChildren(n) : [n])));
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
    return `<${node.name}>${items.map((item) => `<li>${item}</li>`).join('')}</${node.name}>`;
  }

  // --- Blocks --------------------------------------------------------------

  const blocks = [];
  const last = () => blocks[blocks.length - 1];
  const plain = new Map(); // cards without a border on the live site, and how many are in a row
  const boxed = new Map(); // cards with a border there, and how many are in a row
  const framed = new Set(); // plain ones whose photo has a white frame there
  const unframed = new Set(); // plain ones whose photo has none
  let continues = false; // whether more of the same text, cards or buttons may follow

  function addText(html) {
    if (!html) return;
    // A second list right after the first one belongs to it.
    const block = last();
    if (block?.[0] === 'rich-text-section') {
      const { body } = block[1];
      const joins = html.startsWith('<ul>') && body.endsWith('</ul>') && continues;
      block[1].body = joins ? body.slice(0, -5) + html.slice(4) : body + html;
    } else blocks.push(['rich-text-section', { body: html }]);
    continues = true;
  }

  const addBlock = (type, fields, background) =>
    blocks.push(background ? [type, fields, background] : [type, fields]);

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
    blocks.push(['image', { photo: file, ...(fits && { caption }) }]);
    if (caption && !fits) addText(`<p>${escape(caption)}</p>`);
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

  function addCard(node, heading) {
    const img = first(node, (n) => isTag(n, 'img') && !!photo(n));
    const link = first(heading, (n) => isTag(n, 'a'));
    // Everything beside the heading, wherever the image left it
    const rest = getChildren(heading.parent).filter((n) => n !== heading);
    const card = hasClass(node, 'card') ? node : first(node, (n) => hasClass(n, 'card'));
    // The links at the bottom of a card are outside of the part with its text.
    const lists = card && card !== heading.parent ? getChildren(card).filter((n) => hasClass(n, 'list-group')) : [];
    const text = cardText([...rest, ...lists]);
    addItem(
      'cards',
      {
        heading: { text: textOf(heading), level: 'h2' },
        ...(link && { url: href(attr(link, 'href')) }),
        ...(img && { photo: photo(img) }),
        ...(text && { text }),
      },
      { columns: '2' },
    );
    const item = last()[1].items.at(-1);
    if (card) {
      boxed.set(item, gridColumns(node));
      return;
    }
    const isRow = hasClass(node, 'media'); // its photo is beside the text there
    plain.set(item, isRow ? '1' : gridColumns(node));
    if (!img || isRow) return;
    const hasFrame = first(node, (n) => hasClass(n, 'thumbnail') && !!first(n, (child) => child === img));
    (hasFrame ? framed : unframed).add(item);
  }

  /** Cards per row of a grid. The live site sets them by script, for each kind of grid. */
  function gridColumns(item) {
    const scripts = every(main, (n) => n.type === 'script').map((n) => textContent(n)).join('\n');
    for (const [, name, size] of scripts.matchAll(/'\.grid-item\.([\w-]+)'\s*\)\.addClass\(\s*'col-\w+-(\d+)'/g)) {
      if (hasClass(item, name)) return { 3: '4', 4: '3' }[size] || '2';
    }
    return '2';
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
      if (perRow.size === 1 && !perRow.has(undefined)) block.columns = [...perRow][0];
      const columns = new Set(block.items.map((item) => plain.get(item)));
      if (columns.size !== 1 || columns.has(undefined)) continue;
      const photos = block.items.filter((item) => item.photo);
      const style = [['plain', framed], ['unframed', unframed]].find(([, set]) => photos.every((item) => set.has(item)))?.[0];
      if (style) Object.assign(block, { style, columns: [...columns][0] });
    }
  }

  /** Slides with a name, "Study: You'll ...", are cards: nothing gets missed there. */
  function addSlides(slides) {
    const isNamed = (slide) => {
      const caption = first(slide, (n) => hasClass(n, 'carousel-caption'));
      return !!caption && SLIDE_NAME.test(textContent(caption));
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

  /** A slide has no heading, but its text starts with one: "Study: You'll ..." */
  function addSlide(slide) {
    const img = first(slide, (n) => isTag(n, 'img'));
    const caption = first(slide, (n) => hasClass(n, 'carousel-caption'));
    const heading = caption && textContent(caption).match(SLIDE_NAME);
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
    if (items.length <= MAX_STATS && items.every(fits)) return addBlock('stats', { items }, colorOf(node));
    const lines = items.map(({ number, label }) => `<li><p><strong>${escape(number)}</strong> ${escape(label)}</p></li>`);
    addText(`<ul>${lines.join('')}</ul>`);
  }

  /** The color behind something, by the name it has here; undefined for none. */
  function colorOf(node) {
    for (let n = node; n && n !== main; n = n.parent) {
      const name = Object.keys(BACKGROUNDS).find((color) => hasClass(n, color));
      if (name) return BACKGROUNDS[name];
    }
    return undefined;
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
   * The cells of a table that only puts a list of links in columns: one row, with
   * mostly links, each in a paragraph of its own. Null for any other table.
   */
  function linkColumns(table) {
    const rows = every(table, (n) => isTag(n, 'tr') && !isHidden(n));
    if (rows.length !== 1) return null;
    const cells = getChildren(rows[0]).filter((n) => isTag(n, 'td') && !!textOf(n));
    const lines = cells.flatMap((cell) => getChildren(cell).filter((n) => !!textOf(n)));
    const isLink = (n) => {
      const link = first(n, (a) => isTag(a, 'a'));
      return !!link && textOf(link) === textOf(n);
    };
    const isList = lines.every((n) => isTag(n, 'p')) && lines.filter(isLink).length > lines.length / 2;
    return isList && cells.length > 1 ? cells : null;
  }

  /** The links as one list, without bullets and with as many columns as the table. */
  function addColumnList(cells) {
    const lines = cells.flatMap((cell) => getChildren(cell).filter((n) => isTag(n, 'p')));
    const items = lines.map((n) => paragraphs(getChildren(n))).filter(Boolean);
    const columns = Math.min(cells.length, MAX_LIST_COLUMNS);
    addText(`<ul class="list-none list-columns-${columns}">${items.map((item) => `<li>${item}</li>`).join('')}</ul>`);
    continues = false; // a list below it is another one
  }

  /** The address of the photo behind something, or null. */
  function backgroundOf(node) {
    const src = (attr(node, 'style') || '').match(/background-image:\s*url\(\s*["']?([^"')]+)/)?.[1];
    return src ? new URL(src.trim(), url).href : null;
  }

  /** Text with buttons on a photo, or on a color given in `look`. */
  function addBand(node, look = {}) {
    const heading = first(node, isHeading);
    const subhead = first(node, (n) => hasClass(n, 'lead') && !!textOf(n));
    const isShort = subhead && textOf(subhead).length <= MAX_SUBHEAD;
    const links = every(node, (n) => isTag(n, 'a') && hasClass(n, 'btn'));
    const buttons = links.map(readButton).filter(Boolean);
    if (!heading) return getChildren(node).forEach(walk);
    blocks.push([
      'cta-band',
      {
        headline: textOf(heading),
        ...(backgroundOf(node) && { photo: { url: backgroundOf(node), alt: '' } }),
        ...look,
        ...(isShort && { subhead: textOf(subhead) }),
        buttons: buttons.slice(0, MAX_BAND_BUTTONS).map(({ label, url: to }) => ({ label, url: to })),
      },
    ]);
    if (subhead && !isShort) walk(subhead);
    links.filter(readButton).slice(MAX_BAND_BUTTONS).forEach(walk);
  }

  function addQuote(node) {
    const source = first(node, (n) => isTag(n, 'footer', 'cite'));
    const quote = first(node, (n) => isTag(n, 'p')) || node;
    const by = source
      ? textNodes(source).map((n) => tidy(n.data)).filter(Boolean).join(', ')
      : '';
    addText(
      `<blockquote>${paragraphs(getChildren(quote))}</blockquote>${by && `<p>${escape(by)}</p>`}`,
    );
  }

  // The highest heading in the text becomes an h2, the ones below it an h3.
  const inCard = (node) => {
    for (let n = node.parent; n && n !== main; n = n.parent) {
      if (['grid-item', 'media-body', 'card', 'bg-primary', 'blockquote-footer'].some((name) => hasClass(n, name))) {
        return true;
      }
    }
    return false;
  };
  const levels = every(main, (n) => isHeading(n) && !isHeadline(n) && !!textOf(n) && !inCard(n))
    .filter((n) => !hasClass(n, 'media-heading'))
    .map((n) => Number(n.name[1]));
  const top = Math.min(...levels);

  function walk(node) {
    if (node.type === 'text') {
      // Text that isn't in a paragraph
      if (node.data.trim()) addText(`<p>${escape(tidy(node.data))}</p>`);
      return;
    }
    const video = (isTag(node, 'iframe') || hasClass(node, 'video')) && youtubeVideo(node);
    if (video) return void addBlock('video', video);
    if (node.type !== 'tag' || isHidden(node) || isHeadline(node) || [column, split].includes(node)) return;

    // Text on a photo, with buttons below it
    if (hasClass(node, 'jumbotron') && backgroundOf(node)) return addBand(node);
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
    if (hasClass(node, 'large-stats')) return addNumbers(node);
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
    const beside = splitColumns(node);
    if (beside) return addItem('split-display', beside.item, { style: beside.style }, colorOf(node.parent));
    // A grid can have all its cards in one item.
    if (hasClass(node, 'grid-item') && every(node, (n) => hasClass(n, 'card')).length > 1) {
      getChildren(node).forEach(walk);
      return;
    }
    if (hasClass(node, 'media') || hasClass(node, 'card') || hasClass(node, 'grid-item')) {
      const heading = first(
        node,
        (n) => !!textOf(n) && (isHeading(n) || hasClass(n, 'h4') || hasClass(n, 'card-title')),
      );
      if (heading) return addCard(node, heading);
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
    if (isTag(node, 'img')) return addImage(node);
    const columns = isTag(node, 'table') && linkColumns(node);
    if (columns) return addColumnList(columns);
    if (isTag(node, 'ul', 'ol')) {
      const cards = every(node, (n) => hasClass(n, 'media'));
      if (cards.length) cards.forEach(walk);
      else addText(list(node));
      return;
    }
    if (isHeading(node)) {
      const text = paragraphs(getChildren(node)).replace(/<\/?p>/g, '').replace(/<\/?(strong|em)>/g, '');
      const tag = Number(node.name[1]) === top ? 'h2' : 'h3';
      continues = false;
      addPhotosIn(node);
      if (text) addText(`<${tag}>${text}</${tag}>`);
      return;
    }

    // A paragraph that looks like a heading, and introduces what is below it
    if (isTag(node, 'p') && ['h1', 'h2', 'h3'].some((name) => hasClass(node, name)) && textOf(node)) {
      const tag = blocks.some(([, { body }]) => body?.includes('<h2>')) ? 'h3' : 'h2';
      return addText(`<${tag}>${escape(textOf(node))}</${tag}>`);
    }

    // Boxes hold other things, or are used as paragraphs.
    const isBox = (n) =>
      isTag(n, 'div', 'p', 'ul', 'ol', 'figure', 'blockquote', 'section', 'img', 'iframe') || isHeading(n) ||
      (isTag(n, 'a') && hasClass(n, 'btn'));
    if (first(node, isBox)) {
      let loose = [];
      const flush = () => {
        addText(paragraphs(loose));
        loose = [];
      };
      for (const child of getChildren(node)) {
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
      return {
        photo: { url: `https://image.mux.com/${id}/thumbnail.jpg?width=1920&time=1`, alt: '' },
        isFrame: true,
      };
    }

    const img = split && first(split, (n) => isTag(n, 'img') && !!attr(n, 'src'));
    if (img) return { photo: { url: new URL(attr(img, 'src'), url).href, alt: attr(img, 'alt') || '' } };

    const hero = first(doc, (n) => hasClass(n, 'jumbotron') && hasClass(n, 'hero'));
    const src = hero && backgroundOf(hero);
    if (!src) return null;
    const note = first(hero, (n) => hasClass(n, 'caption'));
    const caption = note && cardText(getChildren(note));
    const focus = heroFocus();
    return { photo: { url: src, alt: '' }, ...(caption && { caption }), ...(focus && { focus }) };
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
  let title = (named && textOf(named)) || (tab ? textOf(tab).split(' - ')[0] : '');
  let story = null;

  if (storyTitle) {
    title = textOf(storyTitle);
    const picture = first(main, (n) => isTag(n, 'figure') && !isHidden(n));
    if (picture && first(picture, (n) => isTag(n, 'img'))) walk(picture);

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
    const line = (name) => first(main, (n) => hasClass(n, name) && !!textOf(n));
    const author = line('story-author');
    const date = line('story-date');
    if (asRecord) {
      const image = last()?.[0] === 'image' ? blocks.pop()[1] : {};
      story = { ...image, author: author ? textOf(author) : '', date: date ? textOf(date) : '' };
    }
    if (author && !asRecord) addText(`<p>${escape(textOf(author))}</p>`);
    getChildren(storyBody).length && walk(storyBody);
    if (date && !asRecord) addText(`<p>${escape(textOf(date))}</p>`);
  } else {
    getChildren(main).forEach(walk);
  }

  styleCards();
  const department = readDepartment(doc, href, { list, paragraphs });
  const breadcrumbs = !!first(doc, (n) => isTag(n, 'nav') && /^breadcrumb$/i.test(attr(n, 'aria-label') || ''));
  return { title, banner: readBanner(), split: readSplit(), blocks, nav: readNav(column, url, href, readButton), breadcrumbs, department, story };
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
function readNav(column, url, href, readButton) {
  if (!column) return { links: [], side: [], shown: false };
  // The open page isn't a link there, and for a story that is the page above it.
  const self = new URL('.', url).href;

  /** The links of a list, each with those of the list inside it. */
  const linksIn = (list) =>
    getChildren(list)
      .filter((li) => isTag(li, 'li') && !hasClass(li, 'd-md-none'))
      .flatMap((li) => {
        const own = getChildren(li).filter((n) => !isTag(n, 'ul', 'ol'));
        const link = findOne((n) => isTag(n, 'a'), own, true);
        const label = tidy(textContent(link || own));
        if (!label) return [];
        const links = getChildren(li).filter((n) => isTag(n, 'ul')).flatMap(linksIn);
        const to = href(link ? attr(link, 'href') : self);
        return to ? [{ label, url: to, ...(links.length && { links }) }] : [];
      });

  const nav = first(column, (n) => isTag(n, 'nav'));
  const menu = nav && first(nav, (n) => isTag(n, 'ul'));
  return {
    links: menu ? linksIn(menu) : [],
    side: getChildren(column).flatMap(sideBlocks).reduce(joinButtons, []),
    shown: true,
  };

  /** Buttons below each other are one block. */
  function joinButtons(side, block) {
    const above = side.at(-1);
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
      const links = every(node, (n) => isTag(n, 'a')).map((a) => ({
        label: textOf(a),
        url: href(attr(a, 'href')),
      }));
      return links.length ? [['related-links', { title: textOf(title), links }]] : [];
    }
    const video = youtubeVideo(node);
    return video ? [['video', video]] : [];
  }
}

/** The fields of a video on YouTube, from its iframe or what is around that; null for none. */
function youtubeVideo(node) {
  const frame = isTag(node, 'iframe') ? node : first(node, (n) => isTag(n, 'iframe'));
  const src = frame && (attr(frame, 'data-src') || attr(frame, 'src') || '');
  const id = src && src.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]+)/)?.[1];
  if (!id) return null;
  const caption = first(node, (n) => hasClass(n, 'video-caption'));
  return {
    url: `https://www.youtube.com/watch?v=${id}`,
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

/**
 * What the site of a department has around each of its pages.
 * @returns {{ name: string, url: string, menu: { label: string, url: string,
 *   showBelow: boolean }[], footer: Object }|null} null for a page with the main
 *   header, or with a logo for a name. `footer`: as on a page, without `department`
 */
function readDepartment(doc, href, { list, paragraphs }) {
  const name = first(doc, (n) => isTag(n, 'a') && hasClass(n, 'nameText'));
  if (!name) return null;

  const items = every(doc, (n) => isTag(n, 'li') && /^toplink\d+$/.test(attr(n, 'id') || ''));
  const menu = items.flatMap((item) => {
    const link = first(item, (n) => isTag(n, 'a'));
    const url = link && href(attr(link, 'href') || '');
    every(item, (n) => hasClass(n, 'sr-only')).forEach((n) => DomUtils.removeElement(n));
    const showBelow = !!first(item, (n) => hasClass(n, 'dropdown-item'));
    return url ? [{ label: textOf(link), url, showBelow }] : [];
  });

  const footer = first(doc, (n) => isTag(n, 'footer'));
  const row = footer && first(footer, (n) => hasClass(n, 'row'));
  const [main, ...others] = row ? getChildren(row).filter((n) => isTag(n, 'div')) : [];
  const isTitle = (n) => hasClass(n, 'h6');
  const titleIn = (n) => first(n, isTitle);
  return {
    name: textOf(name),
    url: href(attr(name, 'href')),
    menu,
    footer: main
      ? {
          FooterHeading: titleIn(main) ? textOf(titleIn(main)) : '',
          Address: every(main, (n) => isTag(n, 'p'))
            .map((n) => paragraphs(getChildren(n)))
            .join(''),
          SocialLinks: every(main, (n) => isTag(n, 'a') && hasClass(n.parent, 'list-inline-item')).map(
            (n) => ({ platform: attr(n, 'aria-label')?.replace('x-twitter', 'x'), url: attr(n, 'href') }),
          ),
          Columns: others.filter(titleIn).map((column) => {
            const heading = titleIn(column);
            const place = first(heading, (n) => isTag(n, 'a') && /\/map\//.test(attr(n, 'href')));
            const map = place ? `<ul><li><p><a href="${escape(href(attr(place, 'href')))}">Map</a></p></li></ul>` : '';
            const text = textOf(heading);
            DomUtils.removeElement(heading);
            const links = every(column, (n) => isTag(n, 'ul')).slice(0, 1).map(list).join('');
            return { heading: text, links: (map + links).replace('</ul><ul>', '') };
          }),
        }
      : {},
  };
}
