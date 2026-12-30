export default function driver(entry, context) {
  return { ...entry, isPlain: entry.style === 'plain' };
}
