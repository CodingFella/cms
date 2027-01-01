// editor/src/utils/typeStarter.js
//
// Template code for a content type's fields: the snippets offered beside the
// template, and the first template and AI guide of a new type.
// Fields are draft fields, { key, def, items? } (see typeDraft.js).

const kebab = (key) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const indent = (code, by) =>
  code
    .split('\n')
    .map((line) => (line ? ' '.repeat(by) + line : line))
    .join('\n');

/**
 * How to output one field. Only richText may use {{{ }}} on a raw value: it is
 * the only type the server sanitizes. Helpers escape what they are given.
 */
export function snippetFor({ key, def, items = [] }) {
  switch (def.type) {
    case 'richText':
      return `{{{${key}}}}`;
    case 'content':
      return `{{{renderContent ${key}}}}`;
    case 'heading':
      return `{{{renderHeading ${key}}}}`;
    case 'image':
      return `{{{renderImage ${key}}}}`;
    case 'composition':
      return `{{{renderComposition "${key}"}}}`;
    case 'boolean':
      return `{{#if ${key}}}{{/if}}`;
    case 'date':
      return `<time datetime="{{${key}}}">{{formatDate ${key}}}</time>`;
    case 'url':
      return `<a href="{{${key}}}">{{${key}}}</a>`;
    case 'table':
      return `{{> shared/table table=${key} title="${(def.label || 'Table').replace(/"/g, '')}"}}`;
    case 'list':
      return `{{#each ${key}}}\n${indent(markup(items), 2)}\n{{/each}}`;
    default:
      return `{{${key}}}`;
  }
}

/** Settings style the block, so they become data attributes on its element. */
const isSetting = ({ def }) => ['enum', 'choices', 'boolean'].includes(def.type);

const attributes = (fields) =>
  fields
    .filter(isSetting)
    .map(({ key, def }) =>
      def.type === 'boolean'
        ? `{{#if ${key}}} data-${kebab(key)}{{/if}}`
        : ` data-${kebab(key)}="{{${key}}}"`,
    )
    .join('');

function markup(fields) {
  return fields
    .filter((field) => field.key && !isSetting(field))
    .map((field) => {
      const { key, def } = field;
      if (def.type === 'reference') {
        return `{{!-- ${key} is an entry's ID. Load the entry in driver.js to show it. --}}`;
      }
      if (def.type === 'terms') {
        return `{{!-- ${key} is a list of term IDs. Load them with context.loadTerms in driver.js. --}}`;
      }
      if (def.type === 'list') return snippetFor(field);
      const plain = ['text', 'longText', 'number'].includes(def.type);
      const body = plain
        ? `<p>${snippetFor(field)}</p>`
        : snippetFor(field);
      return `{{#if ${key}}}\n  ${body}\n{{/if}}`;
    })
    .join('\n');
}

/** A working template for a new type. */
export function starterTemplate(name, fields) {
  const body = markup(fields);
  const keyed = fields.filter((field) => field.key);
  return `<section class="${name || 'block'}"${attributes(keyed)}>\n${body ? `${indent(body, 2)}\n` : ''}</section>\n`;
}

/** An AGENTS.md outline in the order the existing ones use. */
export function starterGuide(label, description, fields) {
  const guidance = fields
    .filter((field) => field.key)
    .map(({ key, def }) => `### ${key}\n${def.description || ''}`.trimEnd())
    .join('\n\n');
  return [
    `# ${label || 'New block'}`,
    `## Purpose\n${description || ''}`.trimEnd(),
    '## Voice and tone',
    `## Field guidance\n\n${guidance}`.trimEnd(),
    '## Anti-patterns',
  ].join('\n\n') + '\n';
}

/** Whether a template mentions a field inside any {{ }}. */
export function templateUses(template, key) {
  if (!key) return true;
  const code = (template.match(/\{\{[\s\S]*?\}\}/g) || []).join(' ');
  return new RegExp(`\\b${key}\\b`).test(code);
}
