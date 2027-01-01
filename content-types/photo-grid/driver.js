const GAP = 16; // pixels, as gap-4 in the template

const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);

/**
 * Puts the photos in rows. Those in a row share its width by their shapes, which gives
 * them the same height without cutting anything off.
 */
export default function driver(entry, context) {
  const photos = (entry.items || []).flatMap((item) => {
    const media = context.loadImage(item.image);
    return media ? [{ ...item, width: media.width, height: media.height, shape: media.width / media.height }] : [];
  });
  const auto = photos.length === 2 || photos.length === 4 ? 2 : 3;
  const columns = Math.min(Number(entry.columns) || auto, photos.length);

  const rows = [];
  for (let i = 0; i < photos.length; i += columns) rows.push(photos.slice(i, i + columns));
  const shapeOf = (row) => sum(row.map(({ shape }) => shape));
  // The width at which the smallest photo of a row has the size of its file.
  const widest = (row) =>
    Math.min(...row.map(({ height }) => height)) * shapeOf(row) + (row.length - 1) * GAP;
  const full = rows.filter((row) => row.length === columns);
  const width = Math.min(...full.map(widest));

  return {
    ...entry,
    rows: rows.map((row) => {
      // A last row with fewer photos is as high as the one above it.
      const share = row.length < columns ? Math.min(1, shapeOf(row) / shapeOf(rows[0])) : 1;
      return {
        most: Math.round(share < 1 ? Math.min(widest(row), width * share) : width),
        share: Math.round(share * 100),
        photos: row.map((photo) => ({
          ...photo,
          grow: Math.round(photo.shape * 100),
          sizes: `(min-width: 36rem) ${Math.round((photo.shape / shapeOf(row)) * share * 100)}vw, 100vw`,
        })),
      };
    }),
  };
}
