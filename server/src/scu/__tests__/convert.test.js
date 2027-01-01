// server/src/scu/__tests__/convert.test.js
// Made-up pages in the markup of the live site.

import { describe, expect, it, vi } from 'vitest';
import { convertPage, isRecord } from '../convert.js';
import { addressElsewhere, toStory, withPeopleLists, withStoryList } from '../people.js';
import { sectionBanners } from '../sectionBanners.js';

const URL_ = 'https://www.scu.edu/section/page/';
const convert = (main, { aside = '', url = URL_ } = {}) =>
  convertPage(
    `<h1> The  Page </h1><main>${main}</main>${aside && `<aside>${aside}</aside>`}`,
    url,
    (link) => link.replace('https://www.scu.edu/here/', '/here/'),
  );
const blocks = (main) => convert(main).blocks;

describe('convertPage', () => {
  it('turns the opening into lead text and the rest into clean text', () => {
    expect(convert('<div class="lead"><p>Hello &amp; welcome</p></div><p>&nbsp;</p>').title).toBe('The Page');
    expect(
      blocks(`<div class="lead"><p>Hello &amp; welcome</p></div>
        <div><h4>First</h4><p style="x">One <b><span>bold</span> </b>word<br><br>Two</p>
        <h5>Below</h5><script>no()</script><p class="d-none">hidden</p>
        Loose <a href="/here/there/">link</a></div>`),
    ).toEqual([
      [
        'rich-text-section',
        {
          body:
            '<p class="lead">Hello &amp; welcome</p><h2>First</h2><p>One <strong>bold</strong> word</p><p>Two</p>' +
            '<h3>Below</h3><p>Loose <a href="/here/there/">link</a></p>',
        },
      ],
    ]);
  });

  it('keeps links and lists in lead text, with the style on its own paragraphs only', () => {
    expect(
      blocks('<div class="lead"><p>See <a href="/a/">this</a></p><ul><li>One</li></ul></div>')[0][1].body,
    ).toBe(
      '<p class="lead">See <a href="https://www.scu.edu/a/">this</a></p><ul><li><p>One</p></li></ul>',
    );
  });

  it('moves a list between two items into the one above, and joins split lists', () => {
    expect(
      blocks('<ul><li>A</li></ul><ul><li style="x"><ul><li>A1</li></ul></li><li>B</li></ul>')[0][1].body,
    ).toBe('<ul><li><p>A</p></li><li><p>A1</p></li><li><p>B</p></li></ul>');
    expect(blocks('<ul><li>A</li><ul><li>A1</li></ul><li>B</li></ul>')[0][1].body).toBe(
      '<ul><li><p>A</p><ul><li><p>A1</p></li></ul></li><li><p>B</p></li></ul>',
    );
  });

  it('reads the photo and job of a profile with both above its text', () => {
    const html = `<main><h1>Florence</h1><div class="full-profile"><div class="profile-name hide d-none">Ann Example</div>
      <div class='h4'>Director at Example</div>
      <div class="pull-left float-md-left"><img src="/media/ann.jpg" alt="Ann"></div><p>About Ann.</p></div></main>`;
    const read = (options) => convertPage(html, URL_, (link) => link, options);
    const { title, profile, blocks: content } = read({ asRecord: true });
    expect(title).toBe('Ann Example');
    expect(profile).toEqual({
      photo: { url: 'https://www.scu.edu/media/ann.jpg', alt: 'Ann' },
      jobTitle: 'Director at Example',
    });
    expect(content).toEqual([['rich-text-section', { body: '<p>About Ann.</p>' }]]);
  });

  it('gives cards outside of a grid the full width', () => {
    const card = '<div class="card"><div class="card-body"><h3>Dean</h3><p>Text</p></div></div>';
    expect(blocks(card + card)[0][1]).toMatchObject({ columns: '1', items: [{}, {}] });
    expect(blocks(`<div class="row"><div class="col-md-6">${card}</div><div class="col-md-6">${card}</div></div>`)[0][1].columns).toBe('2');
  });

  it('goes on with a numbered list that is split before its inner list', () => {
    const html = `<ol><li><h3>Start</h3><p>Take it</p></li></ol>
      <ol><li style="x"><ol><li>One</li></ol></li><li>Next</li></ol>`;
    expect(blocks(html)[0][1].body).toBe(
      '<ol><li><p><strong>Start</strong></p><p>Take it</p><ol><li><p>One</p></li></ol></li><li><p>Next</p></li></ol>',
    );
  });

  it('reads what buttons do there by script', () => {
    // A button inside of a link
    expect(blocks('<a href="https://a.org/"><button class="btn btn-primary">Watch</button></a>')).toEqual([
      ['buttons', { columns: '2', items: [{ label: 'Watch', url: 'https://a.org/', style: 'primary' }] }],
    ]);
    // A question whose answer opens in a dialog
    const dialog = (label) => `<p><button data-toggle="modal" data-target="#d">${label}</button></p>
      <div id="d" class="modal"><h3>${label}</h3><div class="modal-body"><p>Because.</p></div>
        <div class="modal-footer"><a href="/here/">Website</a><button>Close</button></div></div>`;
    expect(blocks(dialog('Why?'))[0][1].body).toBe('<p><strong>Why?</strong></p><p>Because.</p>');
    // More about a card
    const card = `<div class="card"><h2>Physics</h2><p>Major</p>${dialog('More Information')}</div>`;
    expect(blocks(card)[0][1].items).toEqual([
      { heading: { text: 'Physics', level: 'h2' }, url: '/here/', text: '<p>Major</p><p>Because.</p>' },
    ]);
  });

  it('reads the parts of a main page of a school', () => {
    const [stats, buttons] = blocks(`<div class="large-stats block bg-fog-light"><div class="row">
        <div><div class="large-stats-numbers"><strong>33</strong></div><div>Majors</div><div>&nbsp;</div></div>
        <div><div class="large-stats-numbers"><strong>51</strong></div><div>Minors</div></div></div>
      <a class="btn btn-primary" href="/here/">Find one</a></div>`);
    expect(stats.slice(0, 2)).toEqual([
      'stats',
      { items: [{ number: '33', label: 'Majors' }, { number: '51', label: 'Minors' }] },
    ]);
    expect(buttons[1].items[0].label).toBe('Find one');

    expect(blocks('<div class="lwcw" data-options="id=616&amp;format=html"></div>')[0]).toEqual([
      'events',
      expect.objectContaining({ eventsUrl: 'https://events.scu.edu/live/widget/616', style: 'cards', count: 3 }),
    ]);
    expect(
      blocks(`<div class="d-none" style="display:block !important"><div class="social-grid">
        <a class="facebook" href="https://fb.com/x"><span class="sr-only">Follow us</span></a></div></div>`)[0][1].body,
    ).toContain('<a href="https://fb.com/x">Facebook</a>');
    expect(
      blocks(`<div class="row person-spotlight-inv"><div class="person-spotlight-img"
          style="background-image: url('/media/a.jpg')"></div>
        <div><h3>A story</h3><p>About it</p><a class="btn btn-secondary" href="/here/">Read More</a></div></div>`)[0],
    ).toEqual([
      'spotlight',
      {
        heading: { text: 'A story', level: 'h2' },
        photo: { url: 'https://www.scu.edu/media/a.jpg', alt: '' },
        text: '<p>About it</p>',
        buttonLabel: 'Read the story',
        url: '/here/',
        photoPosition: 'left',
        color: 'white',
      },
    ]);
    expect(
      blocks(`<div class="row person-spotlight"><div class="bg-primary"><h2><a href="/here/">Ann</a></h2></div>
        <div class="person-spotlight-img" style="background-image: url('/media/a.jpg')"></div></div>`)[0][1],
    ).toMatchObject({ url: '/here/', photoPosition: 'right', color: 'brand' });
  });

  it('reads the logo of a school, and a footer without headings', () => {
    const { department } = convertPage(
      `<div class="lockup-container"><a href="/school/"><i class="fa-kit-duotone fa-school-of-x"></i>
        <span class="sr-only">School of X Homepage</span></a></div><main><h1>A</h1></main>
      <footer><div class="row"><div><a class="h6" href="/school/">School of X</a><div>Hall 1<br>Santa Clara</div></div>
        <div><ul><li><a href="/here/">Here</a></li></ul></div></div></footer>`,
      URL_,
      (link) => link,
    );
    expect(department).toMatchObject({ name: 'School of X', logo: 'school-of-x' });
    expect(department.footer.Address).toBe('<p>Hall 1<br>Santa Clara</p>');
    expect(department.footer.Columns).toEqual([{ heading: '', links: expect.stringContaining('Here</a>') }]);
  });

  it('makes a list with columns of a table with columns of links', () => {
    const table = (cells) =>
      `<div class="card"><table><tr style="display: none;"><th>All</th></tr><tr>${cells}</tr></table></div>`;
    const links = `<td><p><a href="/here/a/">A &amp; B</a></p><p><span><a href="/c/">C</a></span></p></td>
      <td><p>No page</p><p>&nbsp;</p><p><a href="/d/">D</a></p></td>`;
    expect(blocks(table(links))).toEqual([
      [
        'rich-text-section',
        {
          body:
            '<ul class="list-none list-columns-2"><li><p><a href="/here/a/">A &amp; B</a></p></li><li><p><a href="https://www.scu.edu/c/">C</a></p></li>' +
            '<li><p>No page</p></li><li><p><a href="https://www.scu.edu/d/">D</a></p></li></ul>',
        },
      ],
    ]);
    // A list below it stays another one, and any other table is only text.
    expect(blocks(`${table(links)}<ul><li>E</li></ul>`)[0][1].body).toContain('D</a></p></li></ul><ul><li><p>E');
    expect(blocks(table('<td><p>Monday</p></td><td><p>9 to 5</p></td>'))[0][1].body).not.toContain('<ul');
  });

  it('makes cards of teasers and grids, and buttons of button links', () => {
    const teaser = (name) => `<div class="news"><ul><li class="media">
      <a><img src="/${name}.jpg" alt="Photo of ${name}. image link to story"></a>
      <div class="media-body"><h2><a href="/${name}.html">${name}</a></h2><p>About ${name}</p></div></li></ul></div>`;
    const [cards, buttons] = blocks(
      `${teaser('one')}${teaser('two')}
       <div class="grid-item"><h4>Three</h4><p>Text</p><h5>Programs</h5><ul><li>X</li></ul></div>
       <div class="grid-item"><a class="btn" href="/here/">Go</a></div>`,
    );
    expect(cards[0]).toBe('cards');
    expect(cards[1].items).toHaveLength(3);
    expect(cards[1].items[0]).toEqual({
      heading: { text: 'one', level: 'h2' },
      url: 'https://www.scu.edu/one.html',
      photo: { url: 'https://www.scu.edu/one.jpg', alt: 'Photo of one' },
      text: '<p>About one</p>',
    });
    expect(cards[1].items[2].text).toBe('<p>Text</p><h3>Programs</h3><ul><li><p>X</p></li></ul>');
    expect(buttons).toEqual([
      'buttons',
      { items: [{ label: 'Go', url: '/here/', style: 'primary' }], columns: '2' },
    ]);
  });

  it('leaves out the border of cards that have none there, unless they have photos without a frame', () => {
    const teaser = (name, img = '') =>
      `<li class="media">${img}<div class="media-body"><div class="h4">${name}</div><p>Text</p></div></li>`;
    const settings = (html) => blocks(html).map(([, { columns, style }]) => [columns, style]);
    expect(settings(teaser('A') + teaser('B'))).toEqual([['1', 'framed']]);
    expect(settings(teaser('A') + teaser('B', '<img src="/b.jpg" alt="B">'))).toEqual([['1', 'beside']]);
    expect(settings('<div class="card"><h3>A</h3><p>Text</p></div>')).toEqual([['1', undefined]]);

    const item = '<div class="grid-item grid-01"><div class="h4">A</div><p>Text</p></div>';
    const script = (size) => `<script>$( '.grid-item.grid-01' ).addClass( '${size}' ).addClass( 'mb-3' );</script>`;
    expect(settings(script('col-lg-4') + item.repeat(3))).toEqual([['3', 'framed']]);
    expect(settings(script('col-md-6') + item.repeat(2))).toEqual([['2', 'framed']]);
  });

  it('makes a card of a person in a table, whose link is for the whole heading', () => {
    const row = `<tr><td><img src="/ann.jpg" alt="Ann"></td><td><p><strong><a href="/ann.pdf">Ann Lee</a>: Up</strong></p><p>Ann writes.</p></td></tr>`;
    const [[type, { style, items }]] = blocks(`<table>${row}</table>`);
    expect([type, style]).toEqual(['cards', 'beside']);
    expect(items).toMatchObject([{ heading: { text: 'Ann Lee: Up' }, url: expect.stringMatching(/ann\.pdf$/), text: '<p>Ann writes.</p>' }]);
  });

  it('makes cards of photos beside a text that starts with a name in bold', () => {
    const bio = (name, more, side = 'col-md-4') =>
      `<div class="row"><div class="${side}"><img src="/a.jpg" alt="Ann"></div><div class="col-md-8"><strong>${name}<br>Director</strong><br>${more}</div></div><hr>`;
    const found = blocks(`<h2>Artists</h2>${bio('Ann Lee', 'She dances.')}${bio('<a href="https://bo.test/">Bo</a>', 'They sing.')}`);
    expect(found[1]).toEqual([
      'cards',
      {
        columns: '1',
        style: 'beside',
        photoShape: 'square',
        photoSize: 'large',
        items: [
          {
            heading: { text: 'Ann Lee', level: 'h3' },
            photo: { url: 'https://www.scu.edu/a.jpg', alt: 'Ann' },
            text: '<p><strong>Director</strong><br>She dances.</p>',
          },
          {
            heading: { text: 'Bo', level: 'h3' },
            url: 'https://bo.test/',
            photo: { url: 'https://www.scu.edu/a.jpg', alt: 'Ann' },
            text: '<p><strong>Director</strong><br>They sing.</p>',
          },
        ],
      },
    ]);
    expect(blocks(bio('Ann', 'Hi.', 'col-md-3'))[0][1].photoSize).toBe('small');
  });

  it('names a card without a heading by its first sentence, if that starts with a link', () => {
    const card = (text) =>
      `<div class="grid-item"><div class="card"><img src="/a.jpg" alt="A"><div class="card-body"><div class="card-text"><p>${text}</p></div></div></div></div>`;
    const titled = '<div class="grid-item"><div class="card"><img src="/b.jpg" alt="B"><h3>Titled</h3></div></div>';
    const found = blocks(
      card('<a href="/guide/">Theatre</a> library guide. An introduction.') +
        card('<a href="/photos/">Photos</a> of <em>a skylark called</em>.') +
        titled,
    );
    expect(found).toHaveLength(1);
    const [[type, { columns, items }]] = found;
    expect([type, columns]).toEqual(['cards', '2']);
    expect(items.map(({ heading, url, text }) => [heading.text, url, text])).toEqual([
      ['Theatre library guide', 'https://www.scu.edu/guide/', '<p>An introduction.</p>'],
      ['Photos of a skylark called', 'https://www.scu.edu/photos/', undefined],
      ['Titled', undefined, undefined],
    ]);
    expect(blocks(card('No link here.'))[0][0]).toBe('image');
  });

  it('names a card by a paragraph that looks like a heading', () => {
    const [[type, { columns, items }]] = blocks('<div class="card"><div class="card-body"><p class="h2">Friday</p><p>At noon</p></div></div>');
    expect([type, columns]).toEqual(['cards', '1']);
    expect(items).toEqual([{ heading: { text: 'Friday', level: 'h2' }, text: '<p>At noon</p>' }]);
  });

  it('keeps the name in the text of such a card when it starts a sentence', () => {
    const row = (text) =>
      `<div class="row"><div class="col-md-3"><img src="/a.jpg" alt="Ann"></div><div class="col-md-9"><p>${text}</p></div></div>`;
    const [[type, { style, items }], ...others] = blocks(row('<strong>Ann Lee</strong>, a senior, dances.') + row('<strong>Bo </strong>is a junior.'));
    expect([type, style, others]).toEqual(['cards', 'beside', []]);
    expect(items.map(({ heading, text }) => [heading.text, text])).toEqual([
      ['Ann Lee', '<p>Ann Lee, a senior, dances.</p>'],
      ['Bo', '<p>Bo is a junior.</p>'],
    ]);
    expect(blocks(row('<strong>Role</strong>: President'))[0][0]).toBe('image');
  });

  it('puts the items of a grid together, also one that comes after another grid', () => {
    const grid = (n) => `<h2>Grid ${n}</h2><div class="row grid-group-grid-00 grid-group-grid-0${n}"></div>`;
    const item = (n, name) => `<div class="grid-item grid-0${n}"><div class="h4">${name}</div><p>Text</p></div>`;
    const found = blocks(grid(1) + item(1, 'A') + grid(2) + item(2, 'B') + item(1, 'C'));
    expect(found.map(([, { body, items }]) => body || items.map(({ heading }) => heading.text))).toEqual([
      '<h2>Grid 1</h2>',
      ['A', 'C'],
      '<h2>Grid 2</h2>',
      ['B'],
    ]);
  });

  it('puts the email and phone of someone quoted below the quote, with their links', () => {
    const [quote, contact] = blocks(`<div class="pull-quote-inv"><img src="/a.jpg" alt=""><blockquote><p>Thanks.</p></blockquote>
      <footer><cite><div><h3><a href="/here/ann/">Ann Example</a></h3><h4>Vice Provost</h4>
      Email:&nbsp;<a href="mailto:ann@example.com">ann@example.com</a><br> Phone: <a href="tel:555-0100">555-0100</a></div></cite></footer></div>`);
    expect(quote[1]).toMatchObject({ name: 'Ann Example', detail: 'Vice Provost' });
    expect(contact[1].body).toBe(
      '<p>Email: <a href="mailto:ann@example.com">ann@example.com</a><br>Phone: <a href="tel:555-0100">555-0100</a></p>',
    );
  });

  it('keeps a linked picture without alt text in an accordion as a photo', () => {
    const [[type, { items }]] = blocks(`<div class="accordion-item"><a href="#accordion-panel-1">Question</a>
      <div id="accordion-panel-1"><p>Answer</p><p><a href="/x/"><img src="/a.jpg" alt=""></a></p></div></div>`);
    expect(type).toBe('accordion');
    expect(items[0].body.map((part) => part.type || 'text')).toEqual(['text', 'image']);
  });

  it('leaves out the border of cards whose photos have a frame there', () => {
    const item = (photo) => `<div class="grid-item">${photo}<h4><a href="/a/">A</a></h4><p>Text</p></div>`;
    const framed = item('<figure class="image thumbnail"><img src="/a.jpg" alt="A"></figure>');
    const settings = (html) => blocks(html).map(([, { columns, style }]) => [columns, style]);
    expect(settings(framed.repeat(2))).toEqual([['2', 'framed']]);
    expect(settings(framed + item(''))).toEqual([['2', 'framed']]);
    const unframed = item('<img src="/b.jpg" alt="B">');
    expect(settings(framed + unframed)).toEqual([['2', undefined]]);
    expect(settings(unframed + item('') + unframed)).toEqual([['2', 'framed']]);
    const portrait = item('<img src="/ann-250x250.jpg" alt="Ann">');
    expect(blocks(portrait + portrait)[0][1]).toMatchObject({ style: 'framed', photoShape: 'square' });
    expect(blocks(portrait + unframed)[0][1]).not.toHaveProperty('photoShape');
  });

  it('keeps photos in headings and lead text, but not icons', () => {
    const img = (name, width) => `<img src="/${name}.jpg" alt="${name}" width="${width}">`;
    const image = (name) => ['image', { photo: { url: `https://www.scu.edu/${name}.jpg`, alt: name } }];
    const text = (body) => ['rich-text-section', { body }];
    expect(
      blocks(`<h2>One</h2><h1>${img('a', 1800)}</h1><p class="lead">Two</p>
        <h2 class="lead">${img('b', 700)}</h2><h2><a href="/x/">${img('icon', 45)}</a></h2><p>Three</p>`),
    ).toEqual([text('<h2>One</h2>'), image('a'), text('<p class="lead">Two</p>'), image('b'), text('<p>Three</p>')]);
  });

  it('keeps all cards of a grid that has them in one item', () => {
    const card = (name) => `<div class="card"><img src="/${name}.jpg" alt=""><div class="h5 card-title">${name}</div></div>`;
    const [[type, { items }]] = blocks(`<div class="grid-item"><div class="card-deck">${card('A')}${card('B')}</div></div>`);
    expect(type).toBe('cards');
    expect(items.map(({ heading, photo }) => [heading.text, photo.url])).toEqual([
      ['A', 'https://www.scu.edu/A.jpg'],
      ['B', 'https://www.scu.edu/B.jpg'],
    ]);
  });

  it('keeps the boxes, links and grid of cards, and the grid of buttons', () => {
    const script = (grid, size) => `<script>$( '.grid-item.${grid}' ).addClass( '${size}' );</script>`;
    const card = `<div class="grid-item g1"><div class="card"><div class="card-body"><h2><a href="/a/">A</a></h2><p>Text</p></div>
      <ul class="list-group"><li><a href="/b/">B</a></li></ul></div></div>`;
    const button = '<div class="grid-item g2"><a class="btn" href="/here/">Go</a></div>';
    const [cards, buttons] = blocks(script('g1', 'col-lg-4') + card.repeat(3) + script('g2', 'col-lg-3') + button.repeat(4));
    expect(cards[1]).toMatchObject({ columns: '3', items: { length: 3 } });
    expect(cards[1]).not.toHaveProperty('style');
    expect(cards[1].items[0].text).toBe(
      '<p>Text</p><ul><li><p><a href="https://www.scu.edu/b/">B</a></p></li></ul>',
    );
    expect(buttons[1]).toMatchObject({ columns: '4', items: { length: 4 } });
  });

  it('reads a page whose headline is on the photo and again in its content', () => {
    const page = convertPage(
      `<div class="jumbotron hero" style="background-image:url(/p.jpg)"><h1>Staff</h1></div>
       <main><h1 class="x">Staff</h1><nav aria-label="Breadcrumb"><a href="/">Home</a></nav>
       <p><span class="lead">Welcome </span></p><p>Some <span class="lead">big</span> words</p></main>`,
      URL_,
      (link) => link,
    );
    expect(page).toMatchObject({ title: 'Staff', breadcrumbs: true });
    expect(page.blocks).toEqual([
      ['rich-text-section', { body: '<p class="lead">Welcome</p><p>Some big words</p>' }],
    ]);
  });

  it('makes a call to action of a band with a photo beside its text', () => {
    const [band, ...rest] = blocks(`<div class="bg-primary"><div class="bg-primary"><h2>Careers</h2><p>Join us</p>
      <a class="btn" href="/jobs/">Explore</a></div>
      <div role="img" aria-label="Portraits" style="background-image:url(/p.jpg);"></div></div>`);
    expect(band).toEqual([
      'cta-band',
      {
        headline: 'Careers',
        subhead: 'Join us',
        photo: { url: 'https://www.scu.edu/p.jpg', alt: 'Portraits' },
        photoPosition: 'beside',
        background: 'brand',
        buttons: [{ label: 'Explore', url: 'https://www.scu.edu/jobs/' }],
      },
    ]);
    expect(rest).toEqual([]);
  });

  it('puts buttons two in a row, however many there are', () => {
    const button = '<div class="grid-item"><a class="btn" href="/here/">Go</a></div>';
    expect(blocks(button.repeat(3))[0][1]).toMatchObject({ columns: '2', items: { length: 3 } });
  });

  it('reads the photo and caption behind the headline, outside of the main content', () => {
    const page = (style) =>
      convertPage(
        `<div class="jumbotron hero" style="${style}"><div class="caption"><p><strong>Note:</strong> Text</p></div>
          <h1>Title</h1></div><main><p>Body</p></main>`,
        URL_,
        (link) => link,
      );
    expect(page('background-image:url(/media/top.jpg);')).toMatchObject({
      title: 'Title',
      banner: {
        photo: { url: 'https://www.scu.edu/media/top.jpg', alt: '' },
        caption: '<p><strong>Note:</strong> Text</p>',
      },
      blocks: [['rich-text-section', { body: '<p>Body</p>' }]],
    });
    expect(page('').banner).toBeNull();
    expect(convert('<p>Body</p>').banner).toBeNull();
  });

  it('makes cards of a carousel, named by how their text starts', () => {
    const [[type, { items }]] = blocks(`<div class="carousel"><button>Pause</button>
      <div class="carousel-item"><img src="/a.jpg" alt="A">
        <div class="carousel-caption"><p><strong>Study:</strong> In a <a href="/b/">nook</a></p></div></div></div>`);
    expect(type).toBe('cards');
    expect(items[0].heading.text).toBe('Study');
    expect(items[0].text).toBe('<p>In a <a href="https://www.scu.edu/b/">nook</a></p>');
  });

  it('makes a slideshow of a carousel whose slides have no names', () => {
    const slide = (name, caption = '') => `<div class="carousel-item"><img src="/${name}.jpg" alt="${name}">
      <div class="carousel-caption"><p>${caption}</p></div></div>`;
    expect(blocks(`<div class="carousel">${slide('a', 'See <a href="/here/">here</a>')}${slide('b')}</div>`)).toEqual([
      [
        'carousel',
        {
          items: [
            { photo: { url: 'https://www.scu.edu/a.jpg', alt: 'a' }, caption: '<p>See <a href="/here/">here</a></p>' },
            { photo: { url: 'https://www.scu.edu/b.jpg', alt: 'b' } },
          ],
        },
      ],
    ]);
  });

  describe('photos side by side', () => {
    const img = (name, width = 760) => `<img src="/${name}.jpg" alt="${name}" width="${width}">`;
    const col = (name, more = '') => `<div class="col-md-6"><p>${img(name)}</p>${more}</div>`;
    const photo = (name) => ({ photo: { url: `https://www.scu.edu/${name}.jpg`, alt: name } });

    it('become one block, with the rows right below each other', () => {
      const row = (a, b) => `<div class="row">${col(a)}${col(b)}</div>`;
      expect(blocks(row('a', 'b') + row('c', 'd') + row('e', 'f'))).toEqual([
        ['photo-grid', { items: ['a', 'b', 'c', 'd', 'e', 'f'].map(photo), columns: '2' }],
      ]);
    });

    it('keep their captions, also from a line that names them by their side', () => {
      const caption = (text) => `<figcaption>${text}</figcaption>`;
      const named = [{ ...photo('a'), caption: 'Ann & Bo' }, { ...photo('b'), caption: 'Cy' }];
      expect(blocks(`<div class="row">${col('a', caption('Ann &amp; Bo'))}${col('b', caption('Cy'))}</div>`)).toEqual([
        ['photo-grid', { items: named, columns: 'auto' }],
      ]);
      expect(blocks(`<p>${img('a', 300)}${img('b', 300)}</p><p>Left: Ann &amp; Bo. Right: Cy.</p>`)).toEqual([
        ['photo-grid', { items: named, columns: 'auto' }],
      ]);
    });

    it('can be cards with only a line of text, which is the caption', () => {
      const card = (name) => `<div class="grid-item grid-02"><div class="card"><img src="/${name}.jpg" alt="${name}">
        <div class="card-body"><p class="card-text">Name of ${name}</p><br></div></div></div>`;
      expect(blocks(card('a') + card('b'))).toEqual([
        ['photo-grid', { items: ['a', 'b'].map((n) => ({ ...photo(n), caption: `Name of ${n}` })), columns: 'auto' }],
      ]);
    });

    it('stay apart if they are wide, or beside text', () => {
      expect(blocks(`<p>${img('a')}${img('b')}</p>`).map(([type]) => type)).toEqual(['image', 'image']);
      const beside = `<div class="row">${col('a')}<div class="col-md-6"><p>Text</p></div></div>`;
      expect(blocks(beside).map(([type]) => type)).not.toContain('photo-grid');
    });
  });

  it('keeps big numbers with the color behind them, or as a list when they do not fit', () => {
    const stats = (number) => `<div class="large-stats bg-agave-dark"><div><div class="large-stats-numbers"><strong>${number}</strong></div>
      <div>of students</div><div>&nbsp;</div></div></div>`;
    expect(blocks(stats('1/3'))).toEqual([['stats', { items: [{ number: '1/3', label: 'of students' }] }, 'accent']]);
    expect(blocks(stats('More than a thousand'))[0][0]).toBe('rich-text-section');
  });

  it('makes a split display of photos beside text', () => {
    const photo = '<div class="splitdisplay-col"><img src="/a.jpg" alt="A"></div>';
    const text = '<div class="splitdisplay-col"><h2>Name</h2><p>Text</p><a class="btn btn-tertiary" href="/here/">Go</a></div>';
    const item = {
      heading: { text: 'Name', level: 'h2' },
      photo: { url: 'https://www.scu.edu/a.jpg', alt: 'A' },
      text: '<p>Text</p>',
      linkLabel: 'Go',
      linkUrl: '/here/',
      linkStyle: 'tertiary',
    };
    const panel = (columns) => `<div class="row sd-bg">${columns}</div>`;
    expect(blocks(`<div class="bg-slate-dark">${panel(photo + text)}${panel(text + photo)}</div>`)).toEqual([
      ['split-display', { style: 'panels', items: [item, item] }, 'dark'],
    ]);
    expect(blocks(`<div class="row">${photo}${text}</div>`)).toEqual([['split-display', { style: 'plain', items: [item] }]]);
    // More than fits in one stays text and images.
    expect(blocks(`<div class="row">${photo}<div><h2>One</h2><h2>Two</h2></div></div>`).map(([type]) => type)).toEqual([
      'image',
      'rich-text-section',
    ]);
  });

  it('keeps photos on the side that text runs around', () => {
    const img = '<img src="/a.jpg" alt="A">';
    const position = (html) => blocks(`${html}<p>Text</p>`)[0][1].position;
    expect(position(`<div class="pull-left float-md-left">${img}</div>`)).toBe('left');
    expect(position(`<div style="margin: 0 0 12px; float: right;">${img}</div>`)).toBe('right');
    expect(position(`<figure class="float-right">${img}<figcaption>Words</figcaption></figure>`)).toBe('right');
    expect(position(img)).toBeUndefined();
    // A box with more in it is a column, not a photo.
    expect(position(`<div class="float-left"><div>${img}</div><p>More</p></div>`)).toBeUndefined();
  });

  it('makes bold text of a heading that only says who wrote the text', () => {
    const body = (html) => blocks(`${html}<p>Text</p>`)[0][1].body;
    expect(body(`<h5>By Ann Lee '19</h5>`)).toMatch(/^<p><strong>By Ann Lee .19<\/strong><\/p>/);
    expect(body('<p class="h5">by Bo T. Ray</p>')).toBe('<p><strong>by Bo T. Ray</strong></p><p>Text</p>');
    expect(body('<h5>By the numbers</h5>')).toMatch(/^<h2>/);
    expect(body('<p>By Ann Lee</p>')).toBe('<p>By Ann Lee</p><p>Text</p>');
  });

  it('makes quotes of paragraphs that are only indented, if they are quotes', () => {
    const indented = (text) => `<p style="padding-left: 40px;">${text}</p>`;
    const long = `<em>${'I will look into it. '.repeat(5).trim()}</em>`;
    const body = (html) => blocks(`<p>Ann says:</p>${html}`)[0][1].body.replace('<p>Ann says:</p>', '');
    expect(body(indented(long) + indented(long))).toBe(`<blockquote><p>${long}</p><p>${long}</p></blockquote>`);
    expect(body(indented('“It is.”'))).toBe('<blockquote><p>“It is.”</p></blockquote>');
    expect(body(indented('Monday, 2 - 4 pm') + indented('<em>A note</em>'))).toBe('<p>Monday, 2 - 4 pm</p><p><em>A note</em></p>');
  });

  it('keeps a quote centered with its source, but no other text outside of bands', () => {
    const centered = (text) => `<p style="text-align: center;">${text}</p>`;
    const sections = blocks(`${centered('Hello')}<p>Text</p>${centered('“It is.”')}${centered('Ann Lee')}<p>More</p>`);
    expect(sections.map(([, { body, align }]) => [body, align])).toEqual([
      ['<p>Hello</p><p>Text</p>', undefined], ['<p>“It is.”</p><p>Ann Lee</p>', 'center'], ['<p>More</p>', undefined],
    ]);
  });

  it('reads the gray line below a photo as its caption', () => {
    const box = (more) => `<div class="pull-right float-md-right"><img src="/a.jpg" alt="A">${more}</div><p>Text</p>`;
    const [image, text] = blocks(box(`<div class="text-muted">Ann and <em>Bo</em></div>`));
    expect(image[1]).toMatchObject({ caption: 'Ann and Bo', position: 'right' });
    expect(text[1].body).toBe('<p>Text</p>');
    // With more text in the box, it isn't only a photo with its caption.
    expect(blocks(box('<p>More</p><div class="text-muted">Ann</div>'))[0][1].caption).toBeUndefined();
  });

  it('makes tiles of photos with a link on a bar', () => {
    const tile = (name, url) => `<div class="grid-item"><a class="site-pointer" href="${url}"><img src="/${name}.jpg" alt="">
      <span class="btn">${name}</span></a></div>`;
    const [, [type, { style, items }]] = blocks(`<h2>Arts</h2>${tile('Museum', '/here/')}${tile('Nowhere', '')}`);
    expect([type, style]).toEqual(['cards', 'tile']);
    expect(items[0]).toMatchObject({ heading: { text: 'Museum', level: 'h3' }, url: '/here/' });
    expect(items[1]).not.toHaveProperty('url');
  });

  it('makes a large call to action of a dark band without a photo', () => {
    expect(
      blocks('<div class="jumbotron dark-cta"><h2>Join</h2><div class="lead">Now</div><a class="btn" href="/here/">Go</a></div>'),
    ).toEqual([
      ['cta-band', { headline: 'Join', background: 'accent', size: 'large', subhead: 'Now', buttons: [{ label: 'Go', url: '/here/' }] }],
    ]);
  });

  it('keeps videos in the text, and the buttons beside it', () => {
    expect(blocks('<p>A</p><div><iframe title="V" data-src="https://www.youtube-nocookie.com/embed/a-B_1"></iframe></div>')[1]).toEqual([
      'video',
      { url: 'https://www.youtube.com/watch?v=a-B_1', title: 'V' },
    ]);
    expect(blocks('<iframe src="https://example.com/embed/a"></iframe>')).toEqual([]);
    const { side } = convert('', { aside: '<a class="btn" href="/here/">A</a> <a class="btn" href="/b/">B</a>' }).nav;
    expect(side).toHaveLength(1);
    expect(side[0][1]).toMatchObject({ columns: '1', items: [{ label: 'A' }, { label: 'B' }] });
  });

  it('skips the dialog about leaving the site, and links to what is behind it', () => {
    const dialog = `<div class="modal" id="warning"><p>You are leaving</p><a class="btn" href="https://example.com/x">Proceed</a></div>
      <script>function openIt() { $('#warning').modal(); }</script>`;
    const link = '<a href="https://example.com/x">Go</a>';
    expect(blocks(`<p><a href="#warning">Go</a></p>${dialog}`)).toEqual([['rich-text-section', { body: `<p>${link}</p>` }]]);
    expect(blocks(`<p><a href="javascript:openIt()">Go</a></p>${dialog}`)[0][1].body).toBe(`<p>${link}</p>`);
    expect(blocks('<p><a href="javascript:other()">Go</a></p>')[0][1].body).toBe('<p>Go</p>');
  });

  it('reads which part of the photo behind the headline shows', () => {
    const focus = (style) =>
      convertPage(`<style>${style}</style><div class="jumbotron hero" style="background-image:url(/a.jpg)"><h1>A</h1></div><main></main>`, URL_, (l) => l)
        .banner.focus;
    expect(focus('.jumbotron.hero { background-position: 0 69% !important; }')).toBe('bottom');
    expect(focus('')).toBeUndefined();
  });

  it('reads a story: its own title, the credit below the picture, author and date', () => {
    const { title, blocks: story } = convert(`
      <figure><img src="/p.jpg" alt="P"><figcaption class="d-none">P</figcaption></figure>
      <h2 class="media-heading">The Story</h2><div class="h5 story-author">Someone</div>
      <div class="story-summary d-none">Summary</div>
      <div id="storyBody"><p><span>Photo by Someone Else</span></p><p>It began.</p>
        <figure><img src="/q.jpg" alt="Q"><figcaption>${'long '.repeat(60)}</figcaption></figure></div>
      <div class="story-date">Dec 1, 2015</div>`);
    expect(title).toBe('The Story');
    expect(story.map(([type]) => type)).toEqual([
      'image',
      'rich-text-section',
      'image',
      'rich-text-section',
    ]);
    expect(story[0][1].caption).toBe('Photo by Someone Else');
    expect(story[1][1].body).toBe('<p>Someone</p><p>It began.</p>');
    expect(story[2][1].caption).toBeUndefined(); // too long for one, so it is text
    expect(story[3][1].body).toMatch(/^<p>long .*<p>Dec 1, 2015<\/p>$/);
  });

  it('reads the column beside the content', () => {
    const aside = `<nav><a class="desktop-title" href="/section/">Section</a><ul>
        <li class="d-md-none"><a href="/section/">Section</a></li>
        <li><span>Page</span><ul><li><a href="/section/page/sub/">Sub</a></li></ul></li>
        <li><a href="/here/">Here</a></li></ul></nav>
      <div class="related-links"><h2 class="related-links-header">See also</h2>
        <ul><li><a href="/here/">Here</a></li><li>No link</li></ul></div>
      <h2>A film</h2>
      <div class="video"><iframe title="Film" data-src="https://www.youtube.com/embed/a-B_1?rel=0"></iframe>
        <p class="video-caption">About it</p></div>`;
    const nav = {
      root: 'https://www.scu.edu/section/',
      links: [
        { label: 'Page', url: URL_, links: [{ label: 'Sub', url: `${URL_}sub/` }] },
        { label: 'Here', url: '/here/' },
      ],
      side: [
        ['related-links', { title: 'See also', links: [{ label: 'Here', url: '/here/' }] }],
        ['rich-text-section', { body: '<h2>A film</h2>' }],
        [
          'video',
          { url: 'https://www.youtube.com/watch?v=a-B_1', title: 'Film', caption: 'About it' },
        ],
      ],
      shown: true,
    };
    expect(convert('', { aside }).nav).toEqual(nav);
    // On a story, the marked page is the one above it.
    expect(convert('', { aside, url: `${URL_}story.html` }).nav).toEqual(nav);
  });

  it('leaves out related links that lead nowhere', () => {
    const aside = '<div class="related-links"><h2>Related</h2><ul><li>Only text</li></ul></div>';
    expect(convert('', { aside }).nav).toEqual({ root: null, links: [], side: [], shown: true });
    expect(convert('').nav.shown).toBe(false);
  });

  it('keeps the title and column of a department page out of its text', () => {
    const { blocks: content, nav } = convertPage(
      `<main><h1>The Page</h1><nav aria-label="Breadcrumb">Home</nav>
      <div class="col"><nav class="sidebar"><ul><li><a href="/here/">Here</a></li></ul></nav>
        <div class="related-links"><b class="related-links-header">Related</b><a href="/here/">Here</a></div></div>
      <p>Text</p></main>`,
      URL_,
      (url) => url.replace('https://www.scu.edu/here/', '/here/'),
    );
    expect(content).toEqual([['rich-text-section', { body: '<p>Text</p>' }]]);
    expect(nav.links).toEqual([{ label: 'Here', url: '/here/' }]);
    expect(nav.side.map(([type]) => type)).toEqual(['related-links']);
  });

  it('finds the title of profiles, and of pages without a headline', () => {
    const titleOf = (html) => convertPage(html, URL_, (url) => url).title;
    expect(titleOf('<h1>Staff</h1><main><div class="profile-name d-none">Jo Doe </div></main>')).toBe('Jo Doe');
    expect(titleOf('<title>Blog - Office - University</title><h1></h1><main></main>')).toBe('Blog');
  });

  it('reads the profile of faculty from the row above its text', () => {
    const html = `<main><h1>Ann Example</h1><div class="row"><div class="col-sm-3"><img src="/media/ann.jpg" alt="Ann"></div>
      <div class="col-sm-9"><h2 class="media-heading">Ann <!-- x -->Example</h2><div class="h4">Professor</div><p><a href="/cv.pdf">CV</a></p>
      <ul id="personContactAExample" class="faculty contact list-inline"><li><a href="mailto:a@example.edu">Email</a></li></ul></div></div>
      <div class="row"><div class="col-sm-12"><hr><p>About Ann.</p><div class="h5">Courses</div><p>Art</p></div></div></main>`;
    expect(isRecord(html)).toBe(true);
    expect(isRecord('<main><p>Page</p></main>')).toBe(false);
    const { title, profile, blocks: content } = convertPage(html, URL_, (link) => link, { asRecord: true });
    expect([title, content]).toEqual(['Ann Example', [['rich-text-section', { body: '<p>About Ann.</p><h2>Courses</h2><p>Art</p>' }]]]);
    expect(profile).toEqual({
      photo: { url: 'https://www.scu.edu/media/ann.jpg', alt: 'Ann' },
      jobTitle: 'Professor',
      email: 'a@example.edu',
      phonebookId: 'AExample',
      links: [{ label: 'CV', url: 'https://www.scu.edu/cv.pdf' }],
    });
  });

  it('makes lists of people of the lists of profiles, in the look they have there', () => {
    const mark = '<!--cid:1,sid:2,ct:248,ly:include/x-->';
    const row = (name) => `${mark}<li class="media"><div class="media-left"><a href="/here/${name}/"><img src="/${name}.jpg"></a></div>
      <div class="media-body"><div class="h4 media-heading"><a href="/here/${name}/">${name}</a></div><div class="h5">Job</div><p></p></div></li>`;
    const list = (rows) => `<h2>Chair</h2><ul class="media-list pagedrows-1">${rows}</ul>`;
    const names = `<ul class="pagedrows-2">${mark}<li><a href="/here/cy/">Cy</a></li></ul>`;
    const read = (html) => convertPage(`<main>${html}</main>`, URL_, (url) => url.replace('https://www.scu.edu/here/', '/here/'), { withPeople: true }).blocks;
    const found = withPeopleLists(read(list(row('ann') + row('bo')) + names), '/page', new Set());
    expect(found.map(([type, { heading, style, columns }]) => [type, heading?.text, style, columns])).toEqual([
      ['people-list', 'Chair', 'beside', '1'],
      ['people-list', undefined, 'links', '1'],
    ]);
    // With a text about each they stay cards, which can show it.
    expect(read(list(row('ann').replace('<p></p>', '<p>About</p>')))[1][0]).toBe('cards');
  });

  it('reads the date, summary and line below the title of a story, and finds one that is elsewhere', async () => {
    const html = (body) => `<main><h1>Stories</h1><h2 class="media-heading">New Book</h2><div class="lead"><p>Writer</p></div>
      <div class="story-summary hide d-none">In short.</div><div id="storyBody">${body}</div><div class="h6 story-date">Sep 7, 2015</div></main>`;
    const read = (body) => convertPage(html(body), URL_, (link) => link, { asRecord: true });
    const { fields, blocks: content, collection } = await toStory(read('<p>Text</p>'), '/news/new-book', []);
    expect([collection, fields]).toEqual(['story', { title: 'New Book', publishDate: '2015-09-07', summary: 'In short.', externalUrl: '', byline: '' }]);
    expect(content.map(([, { body }]) => body)).toEqual(['<p class="lead">Writer</p>', '<p>Text</p>']);
    const positionOf = (place, text = '') =>
      convertPage(html(text).replace('<div class="lead">', '<figure><img src="/a.jpg" alt="A"></figure><div class="lead">') +
        `<script>var pos = '${place}';</script>`, URL_, (to) => to, { asRecord: true }).story.photoPosition;
    expect(['inset', 'top', '', 'thumb'].map((place) => positionOf(place))).toEqual(['right', 'top', 'top', 'none']);
    expect(positionOf('inset', '<p><img src="/a.jpg" alt="A"></p>')).toBe('none'); // it would show twice
    const captionOf = (show, own = '') =>
      convertPage(html('').replace('<div class="lead">', `<figure><img src="/a.jpg" alt="A"><figcaption class="d-none">Ann</figcaption></figure>
        <span id="altCaption" class="d-none">${own}</span><div class="lead">`) +
        `<script>var imgCaption = '${show}';</script>`, URL_, (to) => to, { asRecord: true }).story.caption;
    expect([captionOf('yes'), captionOf('yes', '<p>Ann at work</p>'), captionOf('', '<p>Ann at work</p>')]).toEqual(['Ann', 'Ann at work', undefined]);
    const link = (href) => `<a class="x" href="${href}">New Book</a>`;
    const pages = [{ url: URL_, html: link('/news/new-book.html') + link('https://a.example/book') }];
    expect((await toStory(read(''), '/news/new-book', pages)).fields.externalUrl).toBe('https://a.example/book');
    expect(addressElsewhere('Other', '/news/other', pages)).toBe('');

    // One in the old news section there isn't on the news site, so its text comes here.
    const old = 'https://www.scu.edu/news-and-events/new-book.html';
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, url: old, text: async () => html('<p>All of it</p>') })));
    const moved = await toStory(read(''), '/news/new-book', [{ url: URL_, html: link(old) }]);
    vi.unstubAllGlobals();
    expect(moved.fields.externalUrl).toBe('');
    expect(moved.blocks.map(([, { body }]) => body)).toEqual(['<p class="lead">Writer</p>', '<p>All of it</p>']);

    // Else the same story on the news site, if it has the same title too
    const inNews = async (title) => {
      const story = { link: 'https://news.scu.edu/new-book/', title: { rendered: title }, date: '2015-09-06T00:00:00' };
      vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => [story] })));
      const { fields: found } = await toStory(read(''), '/news/new-book', []);
      vi.unstubAllGlobals();
      return found.externalUrl;
    };
    expect(await inNews('‘New book’')).toBe('https://news.scu.edu/new-book/');
    expect(await inNews('New books')).toBe('');
  });

  it('makes one list of an archive of stories, but keeps a few that were chosen', () => {
    const cards = (...names) => ['cards', { items: names.map((name) => ({ url: `/news/${name}` })) }];
    const stories = new Set(['/news/a', '/news/b', '/news/c']);
    expect(withStoryList([cards('a', 'b'), cards('c')], '/news', stories).map(([type]) => type)).toEqual(['story-list']);
    expect(withStoryList([cards('a', 'b')], '/news', stories)).toEqual([cards('a', 'b')]);
    expect(withStoryList([cards('a', 'x'), cards('c')], '/news', stories)).toEqual([cards('a', 'x'), cards('c')]);
  });

  it('keeps the stories and the text of links in the column beside a page', () => {
    const aside = `<h2>More about Ann</h2><ul class="media-list"><li class="media"><div class="media-body">
      <div class="h4"><a href="/here/">A story</a></div><p>In short.</p></div></li></ul>
      <div class="related-links"><b class="related-links-header">See also</b><ul><li><a href="/here/">Here</a> (on paper)</li></ul></div>`;
    expect(convert('', { aside }).nav.side).toEqual([
      ['rich-text-section', { body: '<h2>More about Ann</h2><p><a href="/here/">A story</a><br>In short.</p>' }],
      ['side-card', { title: 'See also', body: '<ul><li><p><a href="/here/">Here</a> (on paper)</p></li></ul>' }],
    ]);
  });

  it('makes a call to action of text on a photo, with the buttons that fit in it', () => {
    const button = (n) => `<a class="btn btn-primary" href="/${n}/">Go ${n}</a>`;
    const [band, ...rest] = blocks(`<div class="jumbotron"
      style="background-image:url(/p.jpg);color:#fff"><h2>Come</h2><div class="lead">Now</div>
      ${[1, 2, 3, 4].map(button).join('')}</div>`);
    expect(band).toEqual([
      'cta-band',
      {
        headline: 'Come',
        subhead: 'Now',
        photo: { url: 'https://www.scu.edu/p.jpg', alt: '' },
        buttons: [1, 2, 3].map((n) => ({ label: `Go ${n}`, url: `https://www.scu.edu/${n}/` })),
      },
    ]);
    expect(rest).toEqual([
      ['buttons', { items: [{ label: 'Go 4', url: 'https://www.scu.edu/4/', style: 'primary' }], columns: '2' }],
    ]);
  });

  describe('a headline beside a photo or video', () => {
    const convertSplit = (media) =>
      convertPage(
        `<main><div class="sdj"><h1>Come</h1><p class="mb-4">Creating <b>impact</b></p>
          <a class="btn btn-tertiary" href="/apply/">Apply</a>${media}</div><p>Body</p></main>`,
        URL_,
        (link) => link,
      );

    it('reads its text, links and video, and leaves them out of the blocks', () => {
      const page = convertSplit(
        '<video><source src="https://stream.mux.com/aB1/720p.mp4"></video><button>Pause</button>',
      );
      expect(page.title).toBe('Come');
      expect(page.split).toEqual({
        text: '<p>Creating <strong>impact</strong></p>',
        links: [{ label: 'Apply', url: 'https://www.scu.edu/apply/', style: 'tertiary' }],
        videoUrl: 'https://stream.mux.com/aB1/720p.mp4',
      });
      expect(page.banner).toMatchObject({ isFrame: true });
      expect(page.blocks).toEqual([['rich-text-section', { body: '<p>Body</p>' }]]);
    });

    it('takes a photo with its alternative text', () => {
      const page = convertSplit('<img src="/a.jpg" alt="Students">');
      expect(page.banner).toEqual({ photo: { url: 'https://www.scu.edu/a.jpg', alt: 'Students' } });
      expect(page.split).not.toHaveProperty('videoUrl');
    });

    it('is null on other pages', () => {
      expect(convert('<p>Body</p>').split).toBeNull();
    });
  });

  it('reads the name, menu and footer of a department', () => {
    const html = `<ul class="nav-link-list"><li class="nav-item"><a href="https://give.example.com/new">Make a Gift</a></li>
        <li class="nav-item"><a href="/services/">Offices</a></li><li class="nav-item"><a href="/schools-and-centers/ ">Schools</a></li>
        <li class="nav-item dropdown"><a href="#">Search</a></li></ul><a class="nameText" href="/here/">Office</a><ul>
        <li id="toplink1"><a href="/here/a/">A<span class="sr-only">category links</span></a>
          <div><a class="dropdown-item" href="/here/a/b/">B</a></div></li>
        <li id="toplink2"><a href="/c/">C</a></li></ul>
      <h1>The Page</h1><main></main>
      <footer><div class="row"><div><h2 class="h6">The Office</h2><p>Call us</p>
          <ul><li class="list-inline-item"><a aria-label="x" href="https://x.com/office"></a></li></ul></div>
        <div><ul><li><h2 class="h6"><a href="/map/1">Some Hall</a></h2></li><li>Phone</li></ul></div></div></footer>`;
    const { department } = convertPage(html, URL_, (url) => url.replace('https://www.scu.edu/here/', '/here/'));
    expect(department).toEqual({
      name: 'Office',
      url: '/here/',
      menu: [
        { label: 'A', url: '/here/a/', showBelow: true, links: [{ label: 'B', url: '/here/a/b/' }] },
        { label: 'C', url: 'https://www.scu.edu/c/', showBelow: false },
      ],
      links: [{ label: 'Make a Gift', url: 'https://give.example.com/new' }],
      footer: {
        FooterHeading: 'The Office',
        Address: '<p>Call us</p>',
        SocialLinks: [{ platform: 'x', url: 'https://x.com/office' }],
        Columns: [
          {
            heading: 'Some Hall',
            links:
              '<ul><li><p><a href="https://www.scu.edu/map/1">Map</a></p></li><li><p>Phone</p></li></ul>',
          },
        ],
      },
    });
    expect(convert('').department).toBeNull();
  });
});

describe('convertPage on the giving site', () => {
  const img = (src = '/a.jpg', name = '') => `<img src="${src}" alt="A photo" class="${name}">`;

  it('reads all of the main part, also after a </div> too many', () => {
    const html = blocks('<div><p>One</p></div></div></div><div><p>Two</p></div>');
    expect(html).toEqual([['rich-text-section', { body: '<p>One</p><p>Two</p>' }]]);
  });

  it('turns cards with only a number and what it counts into big numbers', () => {
    const card = (n, label, file) =>
      `<div class="grid-item"><div class="card">${img(file)}<div class="card-body"><p>${label}</p><h2>${n}</h2></div></div></div>`;
    expect(blocks(card('15.78%', 'Aid', '/x-px-1.png') + card('$1.94M', 'Raised', '/x-px-3.png'))).toEqual([
      [
        'stats',
        {
          items: [
            { number: '15.78%', label: 'Aid', icon: 'education' },
            { number: '$1.94M', label: 'Raised', icon: 'money' },
          ],
        },
      ],
    ]);
  });

  const accordion = (...panels) =>
    blocks(
      panels
        .map(
          (body, i) => `<div class="accordion-item"><a href="#accordion-panel-${i}"><h3>Item ${i}</h3></a>
            <div class="collapse" id="accordion-panel-${i}">${body}</div></div>`,
        )
        .join(''),
    )[0][1].items.map(({ body }) => body);

  it('keeps photos, tables and headings of an accordion in their place', () => {
    const table = '<table><tr><th>Year</th><th>Total</th></tr><tr><td>2024</td><td>$1</td></tr><tr><td>2025</td><td>$2</td></tr></table>';
    const [mixed, tables, card, empty] = accordion(
      `<h4>Part</h4><p>Before</p><p>${img('/a.png', 'float-right')}</p><p>After</p><h5>Below</h5><p>End</p>`,
      `<p>Text</p>${table}`,
      `<div class="card">${img('/c.png')}<div class="card-body"><h4><a href="/here/c/">Card</a></h4><p>Words</p></div></div>`,
      '',
    );
    expect(mixed).toEqual([
      { text: '<h3>Part</h3><p>Before</p>' },
      { type: 'image', fields: { photo: { url: 'https://www.scu.edu/a.png', alt: 'A photo' }, position: 'right' } },
      { text: '<p>After</p><h4>Below</h4><p>End</p>' },
    ]);
    expect(tables[1]).toMatchObject({ type: 'data-table', fields: { title: 'Item 1, by year' } });
    // Cards can't be in one, but nothing of them gets lost.
    expect(card).toMatchObject([
      { type: 'image', fields: { photo: { url: 'https://www.scu.edu/c.png' } } },
      { text: '<h3><a href="/here/c/">Card</a></h3><p>Words</p>' },
    ]);
    expect(empty).toEqual([]);
  });

  it('keeps numbers and contacts of an accordion as text', () => {
    const [numbers, contact] = accordion(
      '<div class="grid-item"><div class="card"><p>Raised</p><h2>$1.94M</h2></div></div>',
      `<div class="media">${img('/ann.png', 'rounded-circle')}<p class="h4">Ann</p><p>Director</p><p>408-555-0100</p>
        <a href="mailto:ann@example.com">Email</a></div>`,
    );
    expect(numbers).toEqual([{ text: '<p><strong>$1.94M</strong> Raised</p>' }]);
    expect(JSON.stringify(contact)).toMatch(/ann\.png.*Ann<.*Director.*408-555-0100/);
  });

  it('keeps every line of an indented address', () => {
    expect(accordion('<blockquote><div>Ann</div><div>1 Main St</div></blockquote>')[0]).toEqual([
      { text: '<blockquote><p>Ann</p><p>1 Main St</p></blockquote>' },
    ]);
  });

  it('turns an accordion into one block, with picture buttons as real ones', () => {
    const item = (id, title, body, show = '') =>
      `<div class="accordion-item"><a href="#accordion-panel-${id}"><h3>${title}</h3></a>
        <div class="collapse ${show}" id="accordion-panel-${id}">${body}</div></div>`;
    const button = `<a href="/here/give/"><img src="/b.png" alt="Give Now Button"></a>`;
    const [[type, { items }], ...rest] = blocks(
      item(1, 'One', `<h4>Part</h4><p>Text</p><p>${button}</p>`, 'show') + item(2, 'Two', `<p>More</p>${img()}`),
    );
    expect(type).toBe('accordion');
    expect(items).toEqual([
      {
        heading: { text: 'One', level: 'h2' },
        body: [
          { text: '<h3>Part</h3><p>Text</p>' },
          { type: 'buttons', fields: { columns: '2', items: [{ label: 'Make a gift', url: '/here/give/', style: 'primary' }] } },
        ],
        openByDefault: true,
      },
      { heading: { text: 'Two', level: 'h2' }, body: [{ text: '<p>More</p>' }, expect.objectContaining({ type: 'image' })] },
    ]);
    expect(rest).toEqual([]);
  });

  it('keeps the style of an accordion, and starts a new one where it changes', () => {
    const item = (id, name) =>
      `<div class="${name} accordion-item"><a href="#accordion-panel-${id}"><h3>${id}</h3></a>
        <div class="collapse" id="accordion-panel-${id}"><p>Text</p></div></div>`;
    const found = blocks(
      item(1, 'default-accordion') + item(2, 'card-2') + item(3, 'card-2') + item(4, 'card-1 bg-fog-light'),
    );
    expect(found.map(([type, { style, items }]) => [type, style, items.length])).toEqual([
      ['accordion', undefined, 1],
      ['accordion', 'white', 2],
      ['accordion', 'tinted', 1],
    ]);
  });

  it('keeps the photo of a band that has only a gift button, and gives it a headline', () => {
    const band = (label) =>
      `<div class="jumbotron block" style="background-image: url('/b.jpg')"><div class="h1 block-title"></div>
        <a class="btn btn-lg" href="https://example.com/">${label}</a></div>`;
    expect(blocks(band('Make A Gift'))[0]).toMatchObject(['cta-band', { headline: 'Support Santa Clara Students' }]);
    expect(blocks(band('Register'))[0][0]).toBe('buttons');
  });

  it('turns words beside a portrait into a quote', () => {
    const quote = `<div class="row pull-quote-inv"><div><blockquote><p>“Thanks.”</p></blockquote>
      <footer><cite><a href="/here/ann/">Ann Example</a>, Class of 2020</cite></footer></div>
      <div>${img('/a.png', 'rounded-circle')}</div></div>`;
    expect(blocks(quote)).toEqual([
      [
        'quote',
        {
          quote: 'Thanks.',
          name: 'Ann Example',
          detail: 'Class of 2020',
          url: '/here/ann/',
          photo: { url: 'https://www.scu.edu/a.png', alt: 'Ann Example' },
          photoPosition: 'right',
        },
      ],
    ]);
  });

  it('only embeds the forms of a known service', () => {
    const frame = (src) => blocks(`<iframe data-src="${src}"></iframe>`);
    expect(frame('https://scu.az1.qualtrics.com/jfe/form/SV_1')).toEqual([
      ['form-embed', { title: 'The Page', url: 'https://scu.az1.qualtrics.com/jfe/form/SV_1', size: 'tall' }],
    ]);
    expect(frame('https://qualtrics.com.example.com/')).toEqual([]);
  });

  it('reads staff with contact details only when asked to', () => {
    const html = `<h1>Team</h1><main><div class="media">${img('/a.jpg', 'rounded-circle')}<div class="media-body">
      <div class="h4"><a href="https://www.scu.edu/directory/1">Ann Example</a></div>
      <p>Director<br>408-555-0100<br><a href="mailto:ann@example.com">ann@example.com</a></p></div></div></main>`;
    const read = (options) => convertPage(html, URL_, (link) => link, options).blocks;
    expect(read({ withPeople: true })).toEqual([
      [
        'people',
        {
          items: [
            {
              name: 'Ann Example',
              jobTitle: 'Director',
              phone: '408-555-0100',
              email: 'ann@example.com',
              url: 'https://www.scu.edu/directory/1',
              photo: { url: 'https://www.scu.edu/a.jpg', alt: 'Ann Example' },
            },
          ],
        },
      ],
    ]);
    expect(read({}).some(([type]) => type === 'people')).toBe(false);
  });

  it('keeps names in the column of a table under the right heading', () => {
    const table = `<table><tr><th><h5>One</h5></th><th><h5>Two</h5></th></tr>
      <tr><td><p>Ann</p></td><td><p>Bo</p></td></tr></table>`;
    expect(blocks(`<h4>Board</h4>${table}`)).toEqual([
      ['rich-text-section', { body: '<h2>Board</h2><h3>One</h3><p>Ann</p><h3>Two</h3><p>Bo</p>' }],
    ]);
  });

  it('makes a list with columns of a grid with a link in each cell', () => {
    const grid = (size, ...cells) =>
      `<div class="row">${cells.map((cell) => `<div class="col-md-${size}">${cell}<hr></div>`).join('')}</div>`;
    const link = (name) => `<a href="/here/${name}/">${name}</a>`;
    const list = (columns, ...names) =>
      `<ul class="list-none list-columns-${columns}">${names.map((name) => `<li><p>${link(name)}</p></li>`).join('')}</ul>`;
    const two = grid(6, `<p>${link('a')}</p>`, `<p>${link('b')}</p>`, `<p>${link('c')}</p><p>&nbsp;</p>`);
    expect(blocks(`<h2>Programs</h2>${two}${grid(4, link('d'), `&nbsp;${link('e')}`, link('f'))}`)).toEqual([
      ['rich-text-section', { body: `<h2>Programs</h2>${list(2, 'a', 'b', 'c')}${list(3, 'd', 'e', 'f')}` }],
    ]);
    // One with other text in it is no list of links.
    expect(blocks(grid(6, `<p>${link('a')}</p>`, '<p>Some text</p>'))[0][1].body).not.toContain('<ul');
  });

  it('makes lists with columns of names that a table puts side by side', () => {
    const names = (...list) => list.map((name) => `<p>${name}</p>`).join('');
    const officers = `<table><tr><td>${names('<b>President:</b><br>Ann', '<b>Historian:</b><br>Bo')}</td>
      <td>${names('<b>Treasurer:</b><br>Cy')}</td></tr></table>`;
    const boards = `<table><tr><th><h5>First</h5></th><th>Second</th></tr>
      <tr><td>${names('Di', 'Ed')}</td><td>${names('Flo', 'Gus', '&nbsp;')}<h5>Chairs</h5>${names('Hal', 'Ida')}</td></tr></table>`;
    const list = (...items) =>
      `<ul class="list-none list-columns-3">${items.map((item) => `<li><p>${item}</p></li>`).join('')}</ul>`;
    expect(blocks(`<h4>Board</h4>${officers}${boards}`)).toEqual([
      [
        'rich-text-section',
        {
          body:
            `<h2>Board</h2>${list('<strong>President:</strong><br>Ann', '<strong>Historian:</strong><br>Bo', '<strong>Treasurer:</strong><br>Cy')}` +
            `<h3>First</h3>${list('Di', 'Ed')}<h3>Second</h3>${list('Flo', 'Gus')}<h3>Chairs</h3>${list('Hal', 'Ida')}`,
        },
      ],
    ]);
  });

  it('keeps values to compare as a table, named by the heading above', () => {
    const table = `<div><table><tr><th></th><th>Early</th><th>Regular</th></tr>
      <tr><th><strong>Deadline</strong></th><td>May 1</td><td>June 1</td></tr>
      <tr><td colspan="3">Tests</td></tr>
      <tr><th>SAT</th><td colspan="2">April</td></tr></table></div>`;
    const value = {
      columns: [{ text: '' }, { text: 'Early' }, { text: 'Regular' }],
      rows: [['Deadline', 'May 1', 'June 1'], ['Tests', '', ''], ['SAT', 'April', 'April']],
    };
    expect(blocks(`<h2>Dates</h2><p>These apply:</p>${table}<p>After</p>`)).toEqual([
      ['rich-text-section', { body: '<h2>Dates</h2><p>These apply:</p>' }],
      ['data-table', { title: 'Dates', showTitle: false, table: value }],
      ['rich-text-section', { body: '<p>After</p>' }],
    ]);
    expect(blocks(table)[0][1]).toEqual({ title: 'The Page', table: value });
  });

  it('loses no text or links of a table that is neither', () => {
    const mixed = '<table><tr><td>Write to: <p>1 Main St</p></td><td><p>Or call</p><p>us</p></td></tr></table>';
    expect(JSON.stringify(blocks(mixed))).toMatch(/Write to:.*1 Main St.*Or call.*us/);
    const links = `<table><tr><th>Form</th><th>For</th></tr><tr><td><a href="/a/">A</a></td><td>All</td></tr>
      <tr><td>B</td><td>Some</td></tr></table>`;
    expect(JSON.stringify(blocks(links))).toContain('/a/');
  });

  it('goes by what looks like a heading, and not by what is only marked up as one', () => {
    const large = '<p><a style="font-size: 20px !important;"><strong>Our Team</strong><br></a>We help.</p>';
    expect(blocks(`<div class="h3">Ways to Help</div>${large}`)[0][1].body).toBe(
      '<h2>Ways to Help</h2><h2>Our Team</h2><p>We help.</p>',
    );
    const sentence = 'If you have any questions that are not answered below, please feel free to reach out to us.';
    expect(blocks(`<h2>Questions</h2><h2>${sentence}</h2>`)[0][1].body).toBe(
      `<h2>Questions</h2><p class="lead">${sentence}</p>`,
    );
  });

  it('leaves out the link back to a list', () => {
    expect(blocks('<p>Text</p><p><strong>&lt; <a href="/here/">BACK</a></strong></p>')[0][1].body).toBe('<p>Text</p>');
  });

  it('keeps line breaks, also those of short lines that are a <div> each', () => {
    const bodyOf = (html) => blocks(html)[0][1].body;
    expect(bodyOf('<p>One<br>Two<br><br>Three</p>')).toBe('<p>One<br>Two</p><p>Three</p>');
    expect(bodyOf('<h2>Our <br>Team</h2>')).toBe('<h2>Our Team</h2>');
    const long = 'A sentence that is much too long to be one of the lines of an address, so it stays apart.';
    expect(bodyOf(`<div><div>Office</div>\n<div>1 Main St</div><p>City</p><p>Call us.</p><div>${long}</div></div>`)).toBe(
      `<p>Office<br>1 Main St<br>City</p><p>Call us.</p><p>${long}</p>`,
    );
  });

  it('puts a space for a line break where text has only one line', () => {
    const html = `<h1>My<br>Title</h1><main><div class="card"><h3>Two<br/>Words</h3><p>One<br>Two</p></div>
      <a class="btn" href="/here/">Go<br>there</a></main>`;
    const { title, blocks: [[, cards], [, buttons]] } = convertPage(html, URL_, (link) => link);
    expect(title).toBe('My Title');
    expect(cards.items[0]).toMatchObject({ heading: { text: 'Two Words' }, text: '<p>One<br>Two</p>' });
    expect(buttons.items[0].label).toBe('Go there');
  });

  it('marks where the content goes below the sidebar, over the full width', () => {
    const page = (inside, below) => `<h1>Team</h1><main><section><div class="row">
      <div class="col-md-3"><nav class="sidebar"><ul><li><a href="/here/">Here</a></li></ul></nav></div>
      <div class="col-md-9">${inside}</div></div></section>${below}</main>`;
    const types = (html) => convertPage(html, URL_, (link) => link).blocks.map(([type]) => type);
    const line = 'full-width-line';
    expect(types(page('<p>One</p>', '<div><p>Two</p></div><p>Three</p>'))).toEqual(['rich-text-section', line, 'rich-text-section']);
    expect(types(page('<p>One</p>', '<script>1</script>'))).toEqual(['rich-text-section']);
    expect(types(page('', '<p>Two</p>'))).toEqual(['rich-text-section']);
  });

  it('reads a list of staff with a link to the phonebook as people', () => {
    const row = (name, file, link) => `<div class="row"><div class="col-md-4"><img src="${file}" width="500" height="400"></div>
      <div class="col-md-8"><h3>${name}</h3><p>Dean</p><p>408-555-0100</p><p><a href="https://phonebook.scu.edu/${link}">Contact form</a></p></div></div><hr>`;
    const html = `<h1>Team</h1><main>${row('Ann Lee', '/ann.jpg', 'ann')}${row('Bo Ray', '/logofade-760x760.png', 'bo')}</main>`;
    const result = convertPage(html, URL_, (link) => link, { withPeople: true }).blocks;
    expect(result).toHaveLength(1);
    const [type, { items }] = result[0];
    expect(type).toBe('people');
    expect(items[0]).toMatchObject({ name: 'Ann Lee', jobTitle: 'Dean', phone: '408-555-0100', style: 'beside' });
    expect(items[0].photo.alt).toBe('Ann Lee');
    expect(items[1].photo).toBeUndefined();
    const [list] = withPeopleLists(result, '/team', new Set());
    expect(list).toMatchObject(['people-list', { style: 'beside', columns: '1' }]);
  });

  it('makes lists of events that look like one, with the calendar of the section below the last', () => {
    const widgets = ['827', '771'].map((id) => `<div class="lwcw" data-options="id=${id}&amp;format=html"></div>`).join('');
    const list = (id) => ({ eventsUrl: `https://events.scu.edu/live/widget/${id}`, style: 'list', showAll: true });
    const { blocks: content } = convert(widgets, { url: 'https://www.scu.edu/cas/initiatives/' });
    expect(content).toEqual([
      ['events', list('827')],
      [
        'events',
        {
          ...list('771'),
          linkLabel: 'All Arts and Sciences events',
          linkUrl: 'https://events.scu.edu/arts-and-sciences/month/',
        },
      ],
    ]);
    expect(blocks(widgets)[1][1].linkUrl).toBe('https://events.scu.edu/');
  });

  it('keeps the boxes beside a page, with their buttons as links', () => {
    const box = `<div class="card my-3"><div class="card-header">Contact Us</div><div class="card-body">
      <div class="card-text"><p>408-555-0100</p></div><a class="btn" href="mailto: a@scu.edu">email</a></div></div>`;
    const html = `<h1>Team</h1><div class="row"><div class="col"><main><p>Text</p></main></div>
      <aside class="col"><nav class="sidebar"><ul><li><a href="/here/">Here</a></li></ul></nav>${box}</aside></div>`;
    expect(convertPage(html, URL_, (link) => link).nav.side).toEqual([
      ['side-card', { title: 'Contact Us', body: '<p>408-555-0100</p><p><a href="mailto:a@scu.edu">a@scu.edu</a></p>' }],
    ]);
  });

  it('keeps the photo and button of a box beside a page together', () => {
    const box = `<div class="card my-3"><img src="/why.jpg"><div class="card-body">
      <div><a class="btn btn-primary" href="/why/">Why English?</a></div></div></div>`;
    const html = `<h1>Awards</h1><div class="row"><div class="col"><main><p>Text</p></main></div>
      <aside class="col"><nav class="sidebar"><ul><li><a href="/here/">Here</a></li></ul></nav>${box}</aside></div>`;
    const { side } = convertPage(html, URL_, (link) => link).nav;
    expect(side).toEqual([
      ['side-card', expect.objectContaining({ photo: expect.anything(), buttonLabel: 'Why English?', buttonStyle: 'primary' })],
    ]);
  });

  it('reads how many cards are in a row when a script sets it for all grids at once', () => {
    const card = (name) => `<div class="grid-item grid-01"><div class="card"><img src="/${name}.jpg"><div class="card-body">
      <h2><a href="/${name}/">${name}</a></h2></div></div></div>`;
    const script = (size) => `<script>$( '.grid-item').addClass( 'grid-00' ); $( '.grid-item' ).addClass( 'col-lg-${size}' )</script>`;
    const columns = (size) => blocks(`<div class="row">${card('a')}${card('b')}</div>${script(size)}`)[0][1].columns;
    expect([columns(4), columns(3), columns(6)]).toEqual(['3', '4', '2']);
  });

  it('puts stories with photos beside a page on cards', () => {
    const story = (name, img) => `<li class="media"><div class="media-left">${img}</div><div class="media-body">
      <div class="h4"><a href="/${name}/">${name}</a></div><p>About <em>it</em></p></div></li>`;
    const side = (...stories) =>
      convertPage(
        `<h1>Ann</h1><div class="row"><div class="col"><main><p>Text</p></main></div><aside class="col"><nav class="sidebar"><ul>
        <li><a href="/here/">Here</a></li></ul></nav><h2>More</h2><div class="news"><ul>${stories.join('')}</ul></div></aside></div>`,
        URL_,
        (link) => link,
      ).nav.side;
    const [heading, [type, { style, columns, items }]] = side(story('One', '<img src="/one.jpg">'), story('Two', ''));
    expect(heading).toEqual(['rich-text-section', { body: '<h2>More</h2>' }]);
    expect([type, style, columns]).toEqual(['cards', 'framed', '1']);
    expect(items[0]).toMatchObject({ heading: { text: 'One', level: 'h3' }, text: '<p>About <em>it</em></p>' });
    expect(items.map((item) => !!item.photo)).toEqual([true, false]);
    expect(side(story('Two', '')).map(([name]) => name)).not.toContain('cards');
  });

  it('puts a photo in a narrow column at the left of its text, and what follows below both', () => {
    const row = (size) => `<h2>Books</h2><div class="row"><div class="col-md-${size}"><img src="/book.jpg"></div>
      <div class="col-md-9">Ann Lee. <em>Book</em>. 2024.</div></div><ul><li>Article</li></ul>`;
    const [, [type, { position }], text, below] = blocks(row(3));
    expect([type, position]).toEqual(['image', 'left']);
    expect(text[1].body).toBe('<p>Ann Lee. <em>Book</em>. 2024.</p>');
    expect(below[1].body).toBe('<ul><li><p>Article</p></li></ul>');
    expect(blocks(row(6))[1][1]).not.toHaveProperty('position');
  });

  it('makes headings of paragraphs that only look like one, with their links', () => {
    const read = (text) => blocks(text)[0][1].body;
    expect(read('<p class="h4">Careers</p><p>Text</p><p class="h4"><a href="/here/a/">Connect</a></p><p>Text</p>')).toBe(
      '<h2>Careers</h2><p>Text</p><h2><a href="/here/a/">Connect</a></h2><p>Text</p>',
    );
    expect(read('<h2>Part</h2><p class="h4">One</p><p>Text</p><p class="h4">Two</p><p>Text</p>')).toContain('<h3>Two</h3>');
    for (const line of ['By Ann Lee', 'Ann Lee ’19', 'This is a sentence.', '“A quote”']) {
      expect(read(`<p class="h5">${line}</p><p>Text</p>`)).not.toContain('<h');
    }
    expect(read('<p>Text</p><p class="h4">The end</p>')).not.toContain('<h');
  });

  it('gives a card its only button, unless its heading leads somewhere else', () => {
    const card = (heading, label = 'Checklist') => `<div class="grid-item grid-01"><div class="card"><div class="card-body">
      <h2 class="card-title">${heading}</h2><div><a class="btn btn-primary" href="/list/">${label}</a></div></div></div></div>`;
    const read = (...args) => blocks(`<div class="row">${card(...args)}${card(...args)}</div>`)[0][1].items[0];
    expect(read('Major')).toMatchObject({ buttonLabel: 'Checklist', buttonStyle: 'primary', url: expect.stringContaining('/list') });
    expect(read('Major')).not.toHaveProperty('text');
    const linked = read('<a href="/major/">Major</a>');
    expect(linked.url).toContain('/major');
    expect(linked).not.toHaveProperty('buttonLabel');
    expect(linked.text).toContain('Checklist');
    expect(read('Major', 'Read More')).not.toHaveProperty('buttonLabel');
  });

  it('reads students with their graduation year on a line of its own as people', () => {
    const item = (lines) => `<div class="grid-item grid-01"><div class="media"><div class="media-left"><img src="/ann.png"></div>
      <div class="media-body"><div class="h4"><strong>Ann Lee</strong></div><p>${lines}</p></div></div></div>`;
    const read = (lines) =>
      convertPage(`<h1>Team</h1><main><div class="row">${item(lines)}${item(lines)}</div></main>`, URL_, (link) => link, {
        withPeople: true,
      }).blocks;
    const lines = '<strong>Hometown</strong>: Reno, NV<br><strong>Major</strong>: Art<br><strong>Graduation Year</strong>: 2027';
    const [[type, { items }], ...others] = read(lines);
    expect([type, items.length, others]).toEqual(['people', 2, []]);
    expect(items[0]).toMatchObject({ name: 'Ann Lee', style: 'beside', columns: '2' });
    expect(items[0].text).toContain('Reno, NV<br');
    expect(read('<strong>Major</strong>: Art')[0][0]).toBe('cards');
  });

  it('reads students with a class year and their major as people', () => {
    const about = '<h3>Ann Lee ’27</h3><div>Major: Art</div><div>Minor: French</div>';
    const card = `<div class="grid-item"><div class="card"><img src="/ann.png"><div class="card-body">${about}</div></div></div>`;
    const row = `<div class="row"><div class="col-lg-3"><img src="/ann.png"></div><div class="col-lg-9">${about}</div></div>`;
    const read = (html) => convertPage(`<h1>Team</h1><main>${html}</main>`, URL_, (link) => link, { withPeople: true }).blocks;
    const student = { name: 'Ann Lee ’27', text: '<p>Major: Art</p><p>Minor: French</p>' };
    expect(read(`<div class="row">${card}${card}</div>${row}`)).toMatchObject([
      ['people', { items: [{ ...student, style: 'boxed' }, { ...student, style: 'boxed' }] }],
      ['people', { items: [{ ...student, style: 'beside' }] }],
    ]);
    expect(read(row.replace('Major', 'Works on'))[0][0]).toBe('split-display');
    const fellow = row.replace(about, '<h3>Ann Lee \'27</h3>Art<br /><em><i>Her project</i></em><br /><br />Faculty Mentor: <a href="/bo/">Bo Ray</a>');
    const fellowText = '<p>Art<br><em>Her project</em></p><p>Faculty Mentor: <a href="https://www.scu.edu/bo/">Bo Ray</a></p>';
    expect(read(fellow)).toMatchObject([['people', { items: [{ name: "Ann Lee '27", style: 'beside', text: fellowText }] }]]);
  });
});

describe('the banner of a section', () => {
  const ICON = (name, url) => `<a href="${url}"><img src="/media/${name}.png" alt="${name}"></a>`;
  const banner = (title, more = '', style = '') =>
    `<div id="jt-1" class="jumbotron block text-white" style="${style}"><div class="container">${title}${more}</div></div>`;
  const read = (html) => convertPage(html, URL_, (link) => link.replace('https://www.scu.edu/here/', '/here/'));

  it('has its text, social links, and links to the headings after the places they lead to', () => {
    const { section, title, blocks: content } = read(
      banner(
        '<div class="h1 block-title"></div><div class="h1"><a href="/top/">Advising</a></div><p>One line</p>',
        `<p>${ICON('fb', 'https://www.facebook.com/a/')}${ICON('li', 'https://www.linkedin.com/b')}</p><p>&nbsp;</p>
         <div class="d-none d-lg-flex"><a href="#guides">Guides</a><a href="#costs">Costs</a><a href="#gone">Gone</a><a href="/here/b/">B</a></div>`,
      ) +
        `<main><h1>The team</h1><h2>First</h2><p><a id="guides"></a></p><div><h2>Reference Guides</h2></div>
         <p>x</p><a name="costs"></a><h3>Costs</h3></main>`,
    );
    expect(section).toEqual({
      title: 'Advising',
      text: 'One line',
      socialLinks: [
        { platform: 'facebook', url: 'https://www.facebook.com/a/' },
        { platform: 'linkedin', url: 'https://www.linkedin.com/b' },
      ],
      links: [
        { label: 'Guides', url: { toHeading: 'Reference Guides' } },
        { url: { toHeading: 'Costs' } },
        { label: 'B', url: '/here/b/' },
      ],
    });
    expect(title).toBe('The team');
    expect(JSON.stringify(content)).not.toContain('Advising');
  });

  it('prefers a heading with the same text as the link', () => {
    const { section } = read(
      `${banner('<h1>A</h1>', '<a href="#x">Questions</a>')}<main><a id="x"></a><h2>Other</h2><h2>Questions</h2></main>`,
    );
    expect(section.links).toEqual([{ url: { toHeading: 'Questions' } }]);
  });

  it("isn't the title of a page that has one of its own, and may have a photo", () => {
    const html = banner('<h1 class="h1 block-title">The Blog</h1>', '<p>By Ann</p>', 'background-image:url(/media/a.jpg)');
    const page = read(`${html}<main><h1>A post</h1></main>`);
    expect([page.title, page.section.title]).toEqual(['A post', 'The Blog']);
    expect(page.section.photo.url).toBe('https://www.scu.edu/media/a.jpg');
    expect(read(`${html}<main><p>x</p></main>`).title).toBe('The Blog');
  });

  it('is not the opening of a page with a long text, nor a band in the content', () => {
    expect(read(`${banner('<h1>Long</h1>', `<p>${'word '.repeat(60)}</p>`)}<main></main>`).section).toBeNull();
    expect(read(`<h1>P</h1><main>${banner('<h2 class="block-title">Band</h2>')}</main>`).section).toBeNull();
  });

  it('is kept once, at the top of the pages that have the same one', () => {
    const page = (at, title, links = []) => ({ at, section: title && { title, socialLinks: [], links } });
    const link = { label: 'A', url: '/a' };
    const result = sectionBanners(
      [page('/a/b/c', 'Top', [link]), page('/a', 'Top', [link]), page('/a/b', null), page('/a/d', 'Top'), page('/a/e', 'Other')],
      () => null,
    );
    expect(Object.fromEntries([...result].map(([at, [, fields]]) => [at, fields]))).toEqual({
      '/a': { title: 'Top', socialLinks: [], links: [link], showBelow: true },
      '/a/b/c': { links: [link] },
      '/a/e': { title: 'Other', socialLinks: [], links: [] },
    });
    expect(sectionBanners([page('/x/y', 'Here', [link])], () => ({ title: 'Here' })).get('/x/y')).toEqual([
      'section-banner',
      { links: [link] },
    ]);
  });

  it('of a department has its name, photo and the menu of all others, for all its pages', () => {
    const box = (kicker, style = '') =>
      `<div class="subheader py-4 has-dim-2" style="${style}"><div class="h2 mb-0">${kicker}<div class="h2 mb-0">Music</div></div>
       <label for="departments">Departments</label><select id="departments"><option value="/a/">A</option></select></div>`;
    const main = '<h1 class="sr-only">Music</h1><main><h1 class="block-title">Our Program</h1><p>x</p></main>';
    const page = read(box('<div class="body-medium mb-2">Department of </div>', 'background-image:url(/media/music.jpg);') + main);
    expect(page.section).toEqual({
      style: 'department',
      kicker: 'Department of',
      title: 'Music',
      photo: { url: 'https://www.scu.edu/media/music.jpg', alt: '' },
      departmentMenu: true,
      showBelow: true,
      links: [],
    });
    expect(page.title).toBe('Music');
    expect(JSON.stringify(page.blocks)).toContain('Our Program');
    expect(read(box('') + main).section).not.toHaveProperty('kicker');
    expect(read(box('').replace('id="departments"', '') + main).section).toBeNull();
  });

  it('reads all stories in a column, and the cards of a grid with photos beside or round', () => {
    const grid = (name, items) => `<div class="row grid-group-${name}"></div>${items.map((item) => `<div class="grid-item ${name}">${item}</div>`).join('')}`;
    const row = (title, image = '', text = '') =>
      `<li class="media"><div class="media-left"><img src="/${title}.png" alt="" class="${image}"></div><div class="media-body"><div class="h4"><a href="/${title}">${title}</a></div>${text}</div></li>`;
    const cards = (...args) => blocks(grid(...args)).filter(([type]) => type === 'cards').map(([, block]) => block);

    const [list] = cards('grid-01', [`<ul class="media-list">${row('One')}${row('Two')}</ul>`]);
    expect(list).toMatchObject({ style: 'beside', columns: '1', items: [{ heading: { text: 'One' } }, { heading: { text: 'Two' } }] });

    const [pair] = cards('grid-02', [`<ul class="media-list">${row('One')}</ul>`, `<ul class="media-list">${row('Two')}</ul>`]);
    expect(pair).toMatchObject({ style: 'beside', columns: '2' });

    const person = (label, name) => `<div class="h3">${label}</div><ul>${row(name, 'img-circle', '<p>Professor</p>')}</ul>`;
    const [people] = cards('grid-03', [person('Chair', 'Ann'), person('Professor', 'Bo')]);
    expect(people).toMatchObject({ style: 'round', columns: '2' });
    expect(people.items.map(({ text }) => text)).toEqual(['<p><strong>Chair</strong></p><p>Professor</p>', '<p>Professor</p>']);
  });

  it('takes the name of a department from its banner, and keeps the headline in a band as a heading', () => {
    const page = (nav) => `<div class="subheader"><div class="h2"><div class="body-medium">Department of</div><div class="h2">English</div></div><select id="departments"><option value="${new URL(URL_).pathname}">English</option></select></div>${nav}
      <main><div class="block"><h1>English: From Page to Digital Age</h1><p>Text</p></div></main>`;
    const main = convertPage(page(''), URL_, (to) => to);
    expect(main.title).toBe('English');
    expect(main.blocks[0][1].body).toBe('<h2>English: From Page to Digital Age</h2><p>Text</p>');
    expect(convertPage(page('<nav aria-label="Breadcrumb"></nav>'), URL_, (to) => to).title).toBe('English: From Page to Digital Age');
  });

  it('reads videos on Vimeo, also unlisted ones', () => {
    const frame = (rest) => `<div><iframe title="V" data-src="https://player.vimeo.com/video/123456?${rest}"></iframe></div>`;
    expect(blocks(frame('autoplay=1'))[0]).toEqual(['video', { url: 'https://vimeo.com/123456', title: 'V' }]);
    expect(blocks(frame('h=0a1b&badge=0'))[0][1].url).toBe('https://vimeo.com/123456/0a1b');
  });

  it('leaves out bold that a style takes back', () => {
    const text = '<p><strong><span style="font-weight: 400;">Plain</span></strong> and <strong>bold</strong></p>';
    expect(blocks(text)[0][1].body).toBe('<p>Plain and <strong>bold</strong></p>');
  });

  it('shows more of upright photos, such as covers of books', () => {
    const card = (src) => `<div class="card"><img src="${src}" alt=""><h3>Book</h3></div>`;
    const shapeOf = (src) => blocks(`<div class="row">${card(src).repeat(2)}</div>`)[0][1].photoShape;
    expect(shapeOf('/a-800x1200.png')).toBe('square');
    expect(shapeOf('/a-800x600.png')).toBeUndefined();
  });
});
