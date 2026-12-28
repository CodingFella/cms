// editor/src/hooks/useUnsavedGuard.js

import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';

/**
 * Ask before leaving with unsaved changes, by link, back button or closing the
 * tab. Needs a data router (see App.jsx).
 *
 * @param {boolean} dirty
 * @returns {Function} allowLeave - call before navigating away on purpose (the
 *   entry was just deleted, so there is nothing left to save)
 */
export function useUnsavedGuard(dirty) {
  const allowedRef = useRef(false);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !allowedRef.current &&
      currentLocation.pathname !== nextLocation.pathname &&
      // ponytail: native confirm, like useDeleteEntry; swap when a modal exists
      !window.confirm('Leave without saving? Your changes will be lost.'),
  );
  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!dirty) return;
    allowedRef.current = false;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return () => {
    allowedRef.current = true;
  };
}
