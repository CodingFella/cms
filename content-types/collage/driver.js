const number = (value, fallback) => (Number.isFinite(value) ? value : fallback);

export default function driver(entry, context) {
  const items = (entry.items || [])
    .filter(({ image }) => image)
    .map(({ image, left, top, width, turn }, index) => ({
      image,
      // Numbers only, because it goes into a style attribute.
      style: `--i: ${index + 1}; --x: ${number(left, 20)}; --y: ${number(top, 20)}; --w: ${number(width, 40)}; --turn: ${number(turn, 0)}deg`,
    }));
  return { ...entry, items };
}
