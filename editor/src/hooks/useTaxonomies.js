// editor/src/hooks/useTaxonomies.js

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';

/** @returns {Object[]} The taxonomies, with what the user may do; empty while loading */
export function useTaxonomies() {
  const api = useApi();
  const [taxonomies, setTaxonomies] = useState([]);

  useEffect(() => {
    async function load() {
      try {
        setTaxonomies((await api('/editor/terms')).data);
      } catch (err) {
        console.error('Failed to load the taxonomies:', err);
      }
    }
    load();
  }, [api]);

  return taxonomies;
}
