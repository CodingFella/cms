// editor/src/utils/swapPage.js

const STYLESHEET = 'link[rel="stylesheet"]';
const LONGEST_WAIT = 1500; // ms; a stylesheet or font that hangs must not hide the page

const stylesheets = (doc) => [...doc.head.querySelectorAll(STYLESHEET)];
const addresses = (doc) => stylesheets(doc).map((link) => link.getAttribute('href')).join('\n');

/** Resolves once the document's stylesheets, and the fonts they ask for, are in. */
async function styled(doc) {
  await Promise.all(
    stylesheets(doc).map(
      (link) =>
        new Promise((resolve) => {
          link.addEventListener('load', resolve);
          link.addEventListener('error', resolve);
        }),
    ),
  );
  doc.body.getBoundingClientRect(); // lay the text out, which starts its fonts loading
  await doc.fonts?.ready;
}

/**
 * Show new HTML in an open document, without loading it again.
 *
 * The browser doesn't wait for stylesheets added this way, so when they change
 * the page stays hidden until they have loaded. Otherwise it would show
 * unstyled first. When they are the same, they are left alone.
 *
 * @param {Document} doc
 * @param {string} html
 */
export function swapPage(doc, html) {
  const next = new DOMParser().parseFromString(html, 'text/html');
  const root = doc.documentElement;
  root.lang = next.documentElement.lang;

  if (addresses(doc) === addresses(next)) {
    // Something else may have changed, such as the title or inline styles.
    // A stylesheet can also be inside of a <noscript>, which then stays too.
    const rest = ({ head }) =>
      [...head.children].filter((node) => !node.matches(STYLESHEET) && !node.querySelector(STYLESHEET));
    rest(doc).forEach((node) => node.remove());
    doc.head.append(...rest(next));
    doc.body.replaceWith(next.body);
    return;
  }

  root.style.visibility = 'hidden';
  doc.head.replaceWith(next.head);
  doc.body.replaceWith(next.body);
  const timeout = new Promise((resolve) => setTimeout(resolve, LONGEST_WAIT));
  Promise.race([styled(doc), timeout]).then(() => {
    root.style.visibility = '';
  });
}
