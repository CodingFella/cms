// server/src/scu/__tests__/convert.test.js
// Made-up pages in the markup of the live site.

import { describe, expect, it } from 'vitest';
import { convertPage } from '../convert.js';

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
    expect(settings(teaser('A') + teaser('B'))).toEqual([['1', 'plain']]);
    expect(settings(teaser('A') + teaser('B', '<img src="/b.jpg" alt="B">'))).toEqual([['2', undefined]]);
    expect(settings('<div class="card"><h3>A</h3><p>Text</p></div>')).toEqual([['2', undefined]]);

    const item = '<div class="grid-item grid-01"><div class="h4">A</div><p>Text</p></div>';
    const script = (size) => `<script>$( '.grid-item.grid-01' ).addClass( '${size}' ).addClass( 'mb-3' );</script>`;
    expect(settings(script('col-lg-4') + item.repeat(3))).toEqual([['3', 'plain']]);
    expect(settings(script('col-md-6') + item.repeat(2))).toEqual([['2', 'plain']]);
  });

  it('leaves out the border of cards whose photos have a frame there', () => {
    const item = (photo) => `<div class="grid-item">${photo}<h4><a href="/a/">A</a></h4><p>Text</p></div>`;
    const framed = item('<figure class="image thumbnail"><img src="/a.jpg" alt="A"></figure>');
    const settings = (html) => blocks(html).map(([, { columns, style }]) => [columns, style]);
    expect(settings(framed.repeat(2))).toEqual([['2', 'plain']]);
    expect(settings(framed + item(''))).toEqual([['2', 'plain']]);
    expect(settings(framed + item('<img src="/b.jpg" alt="B">'))).toEqual([['2', undefined]]);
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
    expect(convert('', { aside }).nav).toEqual({ links: [], side: [], shown: true });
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
    const html = `<a class="nameText" href="/here/">Office</a><ul>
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
        { label: 'A', url: '/here/a/', showBelow: true },
        { label: 'C', url: 'https://www.scu.edu/c/', showBelow: false },
      ],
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
