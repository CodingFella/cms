export default function driver(entry, context) {
  return {
    ...entry,
    hasButton: Boolean(entry.buttonText && entry.buttonUrl),
  };
}
