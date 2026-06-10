// editor/src/pages/PageEditor.jsx

import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';

export default function PageEditor() {
  const { id } = useParams();
  const api = useApi();
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) {
      setPage(null);
      setLoading(false);
      return;
    }

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await api(`/editor/entries/page/${id}`);
        setPage(data.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  if (!id) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        Select a page from the tree
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center text-red-600">
        {error}
      </div>
    );
  }

  if (!page) return null;

  const statusMap = {
    approved: { label: 'A', color: 'text-palm' },
    pending: { label: 'P', color: 'text-sunrise-dark' },
    inactive: { label: 'I', color: 'text-gray-600' },
  };

  const status = statusMap[page.status] || statusMap.pending;

  return (
    <div className="flex-1 flex flex-col overflow-y-auto">
      <div className="px-8 py-6">
        {/* Title + status */}
        <div className="flex items-baseline gap-3 mb-2">
          <h1 className="font-medium leading-[1.1]" style={{ fontSize: 36 }}>
            {page.fields?.title}
          </h1>
          <span className={`text-base font-medium ${status.color}`}>
            {status.label}
          </span>
        </div>

        {/* Path */}
        <p className="text-sm text-gray-500">{page.path}</p>
      </div>

      {/* Composition canvas placeholder */}
      <div className="flex-1 px-8 pb-8">
        <p className="text-gray-400">Composition canvas goes here</p>
      </div>
    </div>
  );
}