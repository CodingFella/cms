export default function driver(entry, context) {
  const paddingMap = {
    none: '0',
    small: '1rem',
    medium: '2rem',
    large: '4rem',
  };
  const maxWidthMap = { full: '100%', wide: '1200px', narrow: '800px' };

  return {
    ...entry,
    paddingValue: paddingMap[entry.padding] || '2rem',
    maxWidthValue: maxWidthMap[entry.maxWidth] || '100%',
  };
}
