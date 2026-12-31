// editor/src/pages/TypesSection.jsx

import { Navigate, useOutletContext, useParams } from 'react-router-dom';
import TypeEditor from '@/pages/TypeEditor';

/** TypesSection - content types, for the roles that can work on them. */
export default function TypesSection({ create = false }) {
  const { name } = useParams();
  const { typeList, canSeeTypes, preview } = useOutletContext();
  const { types, editable, loading, error, refresh } = typeList;

  if (!canSeeTypes) return <Navigate to="/pages" replace />;

  const message =
    error ||
    (loading && 'Loading...') ||
    (create && !editable && "Content types can't be created on this server") ||
    (!create && !name && (editable ? 'Select a content type, or create one' : 'Select a content type'));
  if (message) {
    return (
      <div
        className={`flex flex-1 items-center justify-center ${error ? 'text-danger-ink' : 'text-ink-muted'}`}
      >
        {message}
      </div>
    );
  }

  // The key gives each type its own draft, tab and open fields.
  return (
    <TypeEditor
      key={name || ''}
      name={name}
      types={types}
      editable={editable}
      preview={preview}
      onChanged={refresh}
    />
  );
}
