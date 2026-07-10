// editor/src/hooks/useRemoveBlock.js

import { useState } from 'react';
import { useApi } from '@/hooks/useApi';

/**
 * Remove a block from an entry's composition after a confirmation prompt:
 *   1. Drop the block's row from the composition field and save the entry
 *   2. Soft-delete the block entry itself
 *
 * The composition is saved first so a failed delete leaves an invisible
 * orphan (soft, still parented) rather than a dangling reference. Layouts
 * with an explicit slotPosition get it decremented when a row before the
 * slot is removed, so the page-content marker stays put visually.
 *
 * Generic over pages (field 'body') and layouts (field 'composition'),
 * mirroring useAddBlock.
 *
 * @param {Object}   entry        - The current entry (page or layout)
 * @param {Object}   opts
 * @param {string}   opts.type    - Content type segment for URLs ('page' | 'layout')
 * @param {string}   opts.field   - Composition field name ('body' | 'composition')
 * @param {Function} opts.onSaved - (updatedEntry) => void, to refresh entry state
 * @returns {{ removeBlock, removing }}
 */
export function useRemoveBlock(entry, { type, field, onSaved }) {
  const api = useApi();
  const [removing, setRemoving] = useState(false);

  async function removeBlock(blockId, label = 'this block') {
    // ponytail: native confirm/alert; swap for a modal + toast when a design exists
    if (!window.confirm(`Remove ${label} from this ${type}?`)) return;

    setRemoving(true);
    try {
      const current = entry.fields?.[field] || [];
      const idx = current.findIndex((r) =>
        (r.row || []).some((cell) => cell.blockId === blockId),
      );
      const updatedRows = current.filter((_, i) => i !== idx);

      const fields = { ...entry.fields, [field]: updatedRows };
      const slot = entry.fields?.slotPosition;
      if (typeof slot === 'number' && idx !== -1 && idx < slot) {
        fields.slotPosition = slot - 1;
      }

      const updated = await api(`/editor/entries/${type}/${entry.id}`, {
        method: 'PUT',
        body: { fields },
      });

      await api(`/editor/entries/block/${blockId}`, { method: 'DELETE' });

      onSaved?.(updated.data);
    } catch (err) {
      window.alert(err.message);
    } finally {
      setRemoving(false);
    }
  }

  return { removeBlock, removing };
}
