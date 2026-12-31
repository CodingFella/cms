// Two columns as long as each has 20rem, and never a third
const COLUMNS = {
  1: '',
  2: 'grid-cols-[repeat(auto-fill,minmax(min(100%,max(20rem,40%)),1fr))]',
};

const CROPPED = 'block aspect-square h-auto w-full object-cover object-[50%_20%]';

// The look of the photos in each style
const PHOTOS = {
  cards: { photoBoxClass: '', photoClass: CROPPED, photoSizes: '(min-width: 576px) 240px, 50vw' },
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
  const columns = COLUMNS[entry.columns] || '';
  return {
    ...entry,
    ...list,
    isPortraits,
    isLarge,
    hasContact: list.isList || isPortraits || isLarge,
    ...(PHOTOS[entry.style] || PHOTOS.cards),
    // Everyone without a photo gets the same picture, if the site has one.
    // Otherwise they keep the space for it, so that all names line up.
    noPhoto,
    hasPhotos: !!noPhoto || list.items.some(({ image }) => image),
    gridClass: isPortraits
      ? `gap-x-6 gap-y-10 ${columns}`
      : isLarge
        ? 'is-large gap-9'
        : list.isList
          ? `is-list gap-6 ${columns}`
          : '',
    items: list.items.map((person) => ({
      ...person,
      department: context.loadTerms(person.departments?.slice(0, 1))[0]?.name,
    })),
  };
}
