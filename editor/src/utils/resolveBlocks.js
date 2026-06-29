// editor/src/utils/resolveBlocks.js

/**
 * Flatten composition rows into a flat list of cells.
 * Body/composition shape: [{ row: [{ blockId, span }] }].
 *
 * @param {Array} rows - Composition rows
 * @returns {{ blockId: string, span: number }[]}
 */
export function flattenCells(rows) {
  const cells = [];
  for (const row of rows || []) {
    for (const cell of row.row || []) {
      cells.push({ blockId: cell.blockId, span: cell.span });
    }
  }
  return cells;
}

/**
 * Resolve composition rows into full block entries by fetching each block.
 * Shared by useCompositionBlocks (page/layout composition) and useLayout.
 *
 * @param {Function} api - The useApi() fetcher
 * @param {Array} rows - Composition rows
 * @returns {Promise<{ id: string, span: number, entry: Object }[]>}
 */
export async function resolveBlocks(api, rows) {
  const cells = flattenCells(rows);
  return Promise.all(
    cells.map(async (cell) => {
      const data = await api(`/editor/entries/block/${cell.blockId}`);
      return { id: cell.blockId, span: cell.span, entry: data.data };
    }),
  );
}
