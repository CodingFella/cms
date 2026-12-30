export default function driver(entry, context) {
  const { style } = entry;
  return {
    ...entry,
    style: style || 'boxed',
    isTile: style === 'tile',
    isPlain: style === 'plain' || style === 'unframed',
    isUnframed: style === 'unframed',
  };
}
