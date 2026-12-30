// "88%" and "19th": what comes after the digits is printed smaller.
const PARTS = /^(.*\d)\s?(%|st|nd|rd|th|x|\+)$/i;

export default function driver(entry, context) {
  const items = (entry.items || [])
    // A number means nothing without its label.
    .filter(({ number, label }) => number && label)
    .map((item) => {
      const [, value = item.number, unit] = item.number.trim().match(PARTS) || [];
      return { ...item, value, unit, isWord: /[a-z]/i.test(unit || '') };
    });
  return { ...entry, items };
}
