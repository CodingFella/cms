export default function driver(entry) {
  const hasButton = Boolean(entry.url && entry.buttonLabel);
  const hasContent = Boolean(entry.body || hasButton);
  const isEmpty = !hasContent && !entry.title && !entry.image && !entry.footer;
  return { ...entry, hasButton, hasContent, isEmpty };
}
