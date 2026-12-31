const LOOKS = ['boxed', 'framed', 'beside'];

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
  // How shared/item-grid shows them; the other styles don't use it
  const look = !list.isLinks && !isPortraits && (LOOKS.includes(entry.style) ? entry.style : 'boxed');
  const columns = entry.columns || '3';
  return {
    ...entry,
    ...list,
    look,
    columns,
    photo: 'square',
    photoSize: entry.photoSize || 'small',
    // Everyone without a photo gets the same picture, if the site has one.
    // Otherwise they keep the space for it, so that all names line up.
    noPhoto,
    hasPhotos: !!noPhoto || list.items.some(({ image }) => image),
    ...(isPortraits && {
      // Two columns as long as each has 20rem, and never a third
      gridClass: `gap-x-6 gap-y-10 ${columns === '1' ? '' : 'grid-cols-[repeat(auto-fill,minmax(min(100%,max(20rem,40%)),1fr))]'}`,
    }),
    items: list.items.map((person) => {
      const department = context.loadTerms(person.departments?.slice(0, 1))[0]?.name;
      if (!look) return { ...person, department };
      // What shared/item-grid takes
      const { title, url, image, jobTitle, email, phone, summary } = person;
      return {
        title,
        level: list.level,
        url,
        image,
        lines: [jobTitle, department].filter(Boolean),
        // There is only room for them where the photo isn't above the text.
        ...(look === 'beside' && { email, phone }),
        text: entry.showSummary && summary,
      };
    }),
  };
}
