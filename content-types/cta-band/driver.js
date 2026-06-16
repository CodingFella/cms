export default function driver(entry, context) {
  // hasButton mirrors the hero driver: the button only renders when both
  // text and URL are present, so a half-filled button never ships.
  return {
    ...entry,
    hasButton: Boolean(entry.buttonText && entry.buttonUrl),
  };
}
