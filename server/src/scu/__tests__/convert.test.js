// server/src/scu/__tests__/convert.test.js
// Made-up pages in the markup of the live site.

import { describe, expect, it } from 'vitest';
import { convertPage } from '../convert.js';

const URL_ = 'https://www.scu.edu/section/page/';
const convert = (main, { aside = '', url = URL_ } = {}) =>
  convertPage(
    `<h1> The  Page </h1><main>${main}</main><aside>${aside}</aside>`,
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
    };
    expect(convert('', { aside }).nav).toEqual(nav);
    // On a story, the marked page is the one above it.
    expect(convert('', { aside, url: `${URL_}story.html` }).nav).toEqual(nav);
  });

  it('leaves out related links that lead nowhere', () => {
    const aside = '<div class="related-links"><h2>Related</h2><ul><li>Only text</li></ul></div>';
    expect(convert('', { aside }).nav).toEqual({ links: [], side: [] });
  });
});
