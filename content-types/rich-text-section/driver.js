export default function driver(entry, context) {
  // Map the maxWidth enum to a concrete CSS value (same pattern as container).
  const maxWidthMap = { narrow: '720px', wide: '1100px', full: '100%' };

  return {
    ...entry,
    maxWidthValue: maxWidthMap[entry.maxWidth] || '720px',
  };
}
