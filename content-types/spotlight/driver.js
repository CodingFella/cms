export default function driver(entry) {
  const hasButton = Boolean(entry.url && entry.buttonLabel);
  return {
    ...entry,
    hasButton,
    headingUrl: hasButton ? null : entry.url, // one link is enough
    isPhotoRight: entry.photoPosition !== 'left',
    boxClass: entry.color === 'brand' ? 'bg-brand' : 'card rounded-none border-0',
  };
}
