// editor/src/hooks/useLinkTarget.js

import { useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { describeUrl, isPageUrl } from '@/utils/links';

/**
 * Where a link leads.
 *
 * @param {string|null} url
 * @returns {{ name: string, address: string, isPage: boolean, missing: boolean,
 *   openUrl: string|null }|null} name: empty while loading; missing: no page is
 *   at that path; openUrl: null when there is nothing to open. A page opens as its
 *   preview, which also works before it is published.
 */
export function useLinkTarget(url) {
  const api = useApi();
  const [found, setFound] = useState({ url: null, page: null, failed: false });
  const isPage = !!url && isPageUrl(url);

  useEffect(() => {
    if (!isPage) return;
    let cancelled = false;
    async function load() {
      let result;
      try {
        const { data } = await api(`/editor/links/target?${new URLSearchParams({ url })}`);
        result = { url, page: data, failed: false };
      } catch {
        result = { url, page: null, failed: true };
      }
      if (!cancelled) setFound(result);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [api, url, isPage]);

  if (!url) return null;
  if (!isPage) {
    // An anchor would lead to a place in the editor.
    const openUrl = url.startsWith('#') ? null : url;
    return { ...describeUrl(url), isPage, missing: false, openUrl };
  }
  const loaded = found.url === url;
  const page = loaded ? found.page : null;
  const missing = loaded && !page && !found.failed;
  let name = '';
  if (page) name = page.label;
  else if (missing) name = 'No page at this address';
  else if (loaded) name = "Couldn't look up this page";
  return {
    name,
    address: url,
    isPage,
    missing,
    openUrl: page && `/preview/page/${page.id}${url.match(/[?#].*$/s)?.[0] ?? ''}`,
  };
}
