// editor/src/hooks/useMediaLibrary.js

import { useCallback, useEffect, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { MAX_IMAGE_BYTES } from '@/utils/media';

const PAGE_SIZE = 48;
const SEARCH_DELAY = 250;

const listUrl = (search, offset) =>
  `/editor/media?${new URLSearchParams({ search, limit: PAGE_SIZE, offset })}`;

/**
 * The media library: images newest first, searching, and uploading.
 *
 * @returns {{
 *   items: Object[], total: number, loading: boolean, error: string|null,
 *   search: string, setSearch: Function,
 *   loadMore: Function, loadingMore: boolean,
 *   upload: (files: File[]) => Promise<Object[]>,
 *   uploading: { name: string, index: number, count: number }|null,
 *   uploadErrors: { name: string, message: string }[],
 *   replace: (media: Object) => void, reload: Function,
 * }}
 */
export function useMediaLibrary() {
  const api = useApi();
  const [search, setSearch] = useState('');
  const [list, setList] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [uploading, setUploading] = useState(null);
  const [uploadErrors, setUploadErrors] = useState([]);

  // What the shown list was asked for. A new object fetches the list again.
  const [request, setRequest] = useState({ search: '' });
  const reload = useCallback(() => setRequest((prev) => ({ ...prev })), []);

  useEffect(() => {
    if (search === request.search) return;
    const timer = setTimeout(() => setRequest({ search }), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [search, request]);

  useEffect(() => {
    let cancelled = false;
    api(listUrl(request.search, 0))
      .then(({ data, total }) => {
        if (cancelled) return;
        setList({ items: data, total, request });
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, request]);

  async function loadMore() {
    setLoadingMore(true);
    try {
      const { data, total } = await api(listUrl(request.search, list.items.length));
      setList((prev) => {
        // The list was replaced meanwhile, by a search or an upload
        if (prev.request !== list.request) return prev;
        const known = new Set(prev.items.map((m) => m.id));
        return { ...prev, items: [...prev.items, ...data.filter((m) => !known.has(m.id))], total };
      });
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMore(false);
    }
  }

  // One at a time, so one bad file doesn't stop the rest and each can say why.
  async function upload(files) {
    const added = [];
    const failed = [];
    setUploadErrors([]);
    for (const [index, file] of files.entries()) {
      setUploading({ name: file.name, index, count: files.length });
      try {
        if (file.size > MAX_IMAGE_BYTES) {
          throw new Error('This file is too big. The limit is 20 MB');
        }
        const { data } = await api('/editor/media', {
          method: 'POST',
          headers: {
            'Content-Type': file.type.startsWith('image/') ? file.type : 'application/octet-stream',
            'X-Filename': encodeURIComponent(file.name),
          },
          body: file,
        });
        added.push(data);
      } catch (err) {
        failed.push({ name: file.name, message: err.message });
      }
    }
    setUploading(null);
    setUploadErrors(failed);
    if (added.length > 0) {
      // New images don't have to match the search, and would seem to be missing.
      setSearch('');
      setRequest({ search: '' });
    }
    return added;
  }

  const replace = useCallback((media) => {
    setList((prev) => ({
      ...prev,
      items: prev.items.map((m) => (m.id === media.id ? { ...m, ...media } : m)),
    }));
  }, []);

  return {
    items: list.items,
    total: list.total,
    loading,
    error,
    search,
    setSearch,
    loadMore,
    loadingMore,
    upload,
    uploading,
    uploadErrors,
    replace,
    reload,
  };
}
