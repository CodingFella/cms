// editor/src/hooks/useSectionPicker.js

import { useMemo, useState } from 'react';
import { getPagePath } from '@/hooks/usePageTree';
import { closestSection, findSections, sectionRows } from '@/utils/sectionTree';

/**
 * The state of a SectionField: whether its page tree is open, what is typed, and
 * which row the keyboard is on.
 *
 * @param {Object}   pageMap
 * @param {string}   value    - Id of the chosen page, or ''
 * @param {Function} onChange - (id) => void
 * @returns {Object} refocus: the closed field takes the focus back, because it
 *   was closed from within and not by going elsewhere
 */
export function useSectionPicker(pageMap, value, onChange) {
  const [open, setOpen] = useState(false);
  const [refocus, setRefocus] = useState(false);
  const [text, setText] = useState('');
  const [toggled, setToggled] = useState({});
  const [activeId, setActiveId] = useState(null);

  const matches = useMemo(() => findSections(text, pageMap), [text, pageMap]);
  const rows = useMemo(() => {
    if (!open) return [];
    // The branch of the chosen page is open, but not that page itself.
    const branch = new Set(getPagePath(value, pageMap).slice(0, -1).map(({ id }) => id));
    return sectionRows(pageMap, (id) => toggled[id] ?? branch.has(id), matches);
  }, [open, pageMap, value, toggled, matches]);

  // In a search, the keys skip the pages that only show where a match is.
  const stops = matches ? rows.filter(({ page }) => matches.has(page.id)) : rows;
  const active =
    rows.find(({ page }) => page.id === activeId) ||
    (matches ? closestSection(text, stops) : stops.find(({ page }) => page.id === value)) ||
    stops[0];

  function show() {
    setText('');
    setToggled({});
    setActiveId(null);
    setOpen(true);
  }

  function close({ focus }) {
    setRefocus(focus);
    setOpen(false);
  }

  function choose(id) {
    if (id !== value) onChange(id);
    close({ focus: true });
  }

  function toggle({ page, expanded }) {
    setActiveId(page.id);
    setToggled((prev) => ({ ...prev, [page.id]: !expanded }));
  }

  function handleKeyDown(event) {
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!stops.length) return;
      const step = key === 'ArrowDown' ? 1 : -1;
      const next = (stops.indexOf(active) + step + stops.length) % stops.length;
      setActiveId(stops[next].page.id);
    } else if ((key === 'ArrowRight' || key === 'ArrowLeft') && !text && active) {
      // With text, these move the cursor in it.
      event.preventDefault();
      if (active.expanded === (key === 'ArrowLeft')) toggle(active);
      else if (key === 'ArrowLeft' && pageMap[active.page.parent_id]) setActiveId(active.page.parent_id);
      else if (key === 'ArrowRight' && active.expanded) setActiveId(rows[rows.indexOf(active) + 1].page.id);
    } else if (key === 'Enter') {
      event.preventDefault(); // it must not submit a form around the field
      if (active) choose(active.page.id);
    } else if (key === 'Escape') {
      event.stopPropagation();
      close({ focus: true });
    }
  }

  return {
    open,
    refocus,
    text,
    rows,
    matches,
    activeId: active?.page.id,
    show,
    close,
    choose,
    toggle,
    handleKeyDown,
    setActiveId,
    search(next) {
      setText(next);
      setActiveId(null);
    },
  };
}
