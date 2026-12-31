import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { draftFromType } from '@/utils/typeDraft';
import { emptyValue, SAMPLE_IMAGE, sampleSchema, sampleValue, toBlockFields } from '@/utils/typeSample';

const CONTENT_TYPES = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../content-types',
);

const field = (type, def = {}, items) => ({
  id: `id-${def.label || type}`,
  key: type,
  def: { type, label: 'Card title', ...def },
  ...(items && { items }),
});

describe('sampleValue', () => {
  it.each([
    ['text', {}, 'Card title'],
    ['text', { maxLength: 4 }, 'Card'],
    ['text', { default: 'Upcoming' }, 'Upcoming'],
    ['text', { default: 'Upcoming', sample: 'Sample' }, 'Sample'],
    ['richText', { label: 'Q & A <b>' }, '<p>Q &amp; A &lt;b&gt;</p>'],
    ['heading', { levels: ['h3'] }, { text: 'Card title', level: 'h3' }],
    ['number', { min: 5 }, 5],
    ['number', { default: 6 }, 6],
    ['enum', { values: ['a', 'b'] }, ''],
    ['enum', { values: ['a', 'b'], required: true }, 'a'],
    ['image', {}, SAMPLE_IMAGE],
    ['terms', {}, ''],
    ['table', {}, expect.objectContaining({ rows: [['Row 1', '1', '2'], ['Row 2', '1', '2']] })],
  ])('%s %j', (type, def, expected) => {
    expect(sampleValue(field(type, def))).toEqual(expected);
  });

  it('gives a list as many items as it allows, up to three', () => {
    const items = [field('text')];
    expect(sampleValue(field('list', {}, items))).toHaveLength(3);
    expect(sampleValue(field('list', { maxItems: 2 }, items))).toHaveLength(2);
    expect(sampleValue(field('list', { minItems: 4 }, items))).toHaveLength(4);
  });

  it('leaves a list empty that only picks entries', () => {
    expect(sampleValue(field('list', {}, [field('reference')]))).toEqual([]);
  });
});

it('starts a new block with its defaults only', () => {
  expect(emptyValue(field('text'))).toBe('');
  expect(emptyValue(field('boolean', { default: true }))).toBe(true);
});

it('keeps fields without a key out of the block, also inside a list', () => {
  const unnamed = { ...field('text', { label: 'New' }), key: '' };
  const list = field('list', { label: 'L' }, [field('text'), unnamed]);
  const values = { [list.id]: sampleValue(list), [unnamed.id]: 'New' };
  expect(sampleSchema([list])[list.id].of.fields[unnamed.id].label).toBe('New');
  expect(toBlockFields([list, unnamed], values).list[0]).toEqual({ text: 'Card title' });
});

describe('every block type', () => {
  const names = readdirSync(CONTENT_TYPES).filter((n) => existsSync(path.join(CONTENT_TYPES, n, 'schema.json')));
  it.each(names)('has samples for the required fields of %s', (name) => {
    const schema = JSON.parse(readFileSync(path.join(CONTENT_TYPES, name, 'schema.json'), 'utf8'));
    if (schema.entryType !== 'block') return;
    const { fields } = draftFromType({ name, schema, usage: [] });
    const values = toBlockFields(fields, Object.fromEntries(fields.map((f) => [f.id, sampleValue(f)])));
    for (const [key, def] of Object.entries(schema.fields)) {
      if (def.required) expect(values[key], key).toBeTruthy();
    }
  });
});
