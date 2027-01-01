const ALL = 500; // the most programs in one list, which has no pages
const INTERDISCIPLINARY = { slug: 'interdisciplinary', name: 'Interdisciplinary' };
const KINDS = [
  { value: 'major', name: 'Major', plural: 'Majors', isStrong: true },
  { value: 'minor', name: 'Minor', plural: 'Minors' },
];

/** Up to the first sign that ends a sentence, and not an initial such as "B.A." */
const firstSentence = (text) => text.match(/^.*?[a-z\d)]{2}[.!?]["”’]?(?=\s|$)/s)?.[0] || text;

/** What is in a description, as the list shows it. */
const describe = (summary = '', length) =>
  length === 'full' ? summary : length === 'first' ? firstSentence(summary) : '';

export default function driver(entry, context) {
  const list = context.queryList(entry, {
    collection: 'program',
    fields: ['departments'],
    chosen: (entry.chosen || []).map(({ program }) => program),
    count: ALL,
    sort: 'name',
    name: 'Programs',
  });
  const isCards = entry.style === 'cards';
  const isOffered = ({ offeredAs }, kind) => offeredAs === 'both' || offeredAs === kind;
  const programs = list.items
    .filter((program) => !['major', 'minor'].includes(entry.offeredAs) || isOffered(program, entry.offeredAs))
    .map((program) => ({ ...program, departments: context.loadTerms(program.departments) }));

  const found = new Map(programs.flatMap(({ departments }) => departments.map((term) => [term.slug, term])));
  const departments = [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
  // The same one below every name says nothing.
  const isOneDepartment = departments.length === 1 && programs.every((program) => program.departments.length);
  if (departments.length && programs.some((program) => !program.departments.length)) departments.push(INTERDISCIPLINARY);

  const items = programs.map((program) => {
    const kinds = KINDS.filter(({ value }) => isOffered(program, value));
    const [department] = program.departments;
    const line = !isOneDepartment && department?.name !== program.title && department?.name;
    const slugs = program.departments.length ? program.departments.map(({ slug }) => slug) : [INTERDISCIPLINARY.slug];
    return {
      title: program.title,
      level: list.level,
      url: program.url || program.link,
      image: entry.showPhotos !== false && program.image,
      lines: line ? [line] : [],
      tags: kinds.map(({ name, isStrong }) => ({ name, isStrong })),
      text: describe(program.summary, entry.descriptions),
      // What the filters go by
      words: [program.title, ...program.departments.map(({ name }) => name)].join(' ').toLowerCase(),
      options: [...kinds.map(({ value }) => value), ...slugs.map((slug) => `in:${slug}`)].join(' '),
    };
  });

  const kinds = KINDS.filter(({ value }) => programs.some((program) => isOffered(program, value)));
  return {
    ...entry,
    ...list,
    items,
    isEmptyPreview: context.mode === 'preview' && !items.length,
    isCards,
    columns: entry.columns || '2',
    total: items.length,
    isOne: items.length === 1,
    // Only choices that change something
    kinds: kinds.length > 1 && programs.some(({ offeredAs }) => offeredAs !== 'both') ? kinds : [],
    departments: departments.length > 1 ? departments : [],
  };
}
