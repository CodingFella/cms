import { nameWithTitles } from './name.js';

export default function driver(entry, context) {
  const [department, ...others] = context.loadTerms(entry.departments);
  return {
    ...entry,
    id: context.meta.id,
    name: nameWithTitles(entry),
    department,
    positions: [
      ...(entry.positions || []),
      ...others.map(({ name, url }) => ({ department: name, url })),
    ],
    topics: context.loadTerms(entry.topics),
    // "408-554-4000 x1234" can't be dialled as it is written.
    phoneLink: entry.phone?.replace(/\s*(x|ext\.?)\s*/i, ';ext=').replace(/[^\d+;=ext]/g, ''),
    hasContact: !!(entry.email || entry.phone || entry.office),
  };
}
