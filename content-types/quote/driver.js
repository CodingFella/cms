export default function driver(entry, context) {
  return {
    ...entry,
    // Those that were typed or pasted along, because the template adds its own
    quote: (entry.quote || '').trim().replace(/^["“”]+|["“”]+$/g, ''),
    isPhotoRight: entry.photoPosition === 'right',
  };
}
