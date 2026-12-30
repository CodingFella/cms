export default function driver(entry, context) {
  const slides = (entry.items || []).filter(({ image }) => image);
  return {
    ...entry,
    slides: slides.map((slide, index) => ({
      ...slide,
      label: `${index + 1} of ${slides.length}`,
      isFirst: index === 0,
    })),
    hasControls: slides.length > 1,
  };
}
