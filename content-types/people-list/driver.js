// Two columns as long as each has 20rem, and never a third, for the list and the
// round portraits
const TWO_COLUMNS = 'grid-cols-[repeat(auto-fill,minmax(min(100%,max(20rem,40%)),1fr))]';

const CROPPED = 'block aspect-square h-auto w-full object-cover object-[50%_20%]';

// The look of the photos in each style; shared/item-grid has that of the others
const PHOTOS = {
  list: { photoBoxClass: 'mb-4 max-w-36 sm:mb-0', photoClass: CROPPED, photoSizes: '144px' },
  portraits: {
    photoBoxClass: '',
    photoClass: `${CROPPED} rounded-full border border-line`,
    photoSizes: '120px',
  },
  large: {
    photoBoxClass: 'mb-6',
    photoClass: 'photo-frame block h-auto w-full',
    photoSizes: '(min-width: 1200px) 290px, (min-width: 576px) 28vw, 38vw',
  },
};

export default function driver(entry, context) {
  const list = context.queryList(entry, {
    collection: 'person',
    fields: ['departments', 'groups', 'topics', 'tags'],
    chosen: (entry.chosen || []).map(({ person }) => person),
    count: entry.count || 24,
    sort: 'name',
    name: 'People',
  });

  const noPhoto = context.siteConfig?.personPhoto;
  const isPortraits = entry.style === 'portraits';
  const isLarge = entry.style === 'large';
  // How shared/item-grid shows them; the other styles don't use it
  const hasGrid = !list.isList && !list.isLinks && !isPortraits && !isLarge;
  const look = hasGrid && (entry.style === 'framed' ? 'framed' : 'boxed');
  const columns = entry.columns || '3';
  const columnsClass = columns === '1' ? '' : TWO_COLUMNS;
  return {
    ...entry,
    ...list,
    isPortraits,
    isLarge,
    look,
    columns,
    photo: 'square',
    ...PHOTOS[entry.style],
    // Everyone without a photo gets the same picture, if the site has one.
    // Otherwise they keep the space for it, so that all names line up.
    noPhoto,
    hasPhotos: !!noPhoto || list.items.some(({ image }) => image),
    gridClass: isPortraits
      ? `gap-x-6 gap-y-10 ${columnsClass}`
      : isLarge
        ? 'is-large gap-9'
        : list.isList
          ? `is-list gap-6 ${columnsClass}`
          : '',
    items: list.items.map((person) => {
      const department = context.loadTerms(person.departments?.slice(0, 1))[0]?.name;
      if (!look) return { ...person, department };
      // What shared/item-grid takes
      const { title, url, image, jobTitle, summary } = person;
      return {
        title,
        level: list.level,
        url,
        image,
        lines: [jobTitle, department].filter(Boolean),
        text: entry.showSummary && summary,
      };
    }),
  };
}
