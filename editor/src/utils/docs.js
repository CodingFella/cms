// editor/src/utils/docs.js
//
// The notes in the repo's docs/ folder, built into the editor. To add one, add
// a Markdown file that starts with a "# Title" line.

const FILES = import.meta.glob('../../../docs/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Split a Markdown file into its title and the text below it. */
export function parseDoc(path, text) {
  const slug = path.split('/').at(-1).replace(/\.md$/, '');
  const heading = text.match(/^\s*# (.+)\r?\n/);
  return {
    slug,
    title: heading ? heading[1].trim() : slug,
    body: heading ? text.slice(heading[0].length) : text,
  };
}

/** Every note, by title. */
export const DOCS = Object.entries(FILES)
  .map(([path, text]) => parseDoc(path, text))
  .sort((a, b) => a.title.localeCompare(b.title));
