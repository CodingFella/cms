// editor/src/components/fields/LinkCard.jsx

import { LinkIcon, PageIcon } from '@/components/icons';
import { useLinkTarget } from '@/hooks/useLinkTarget';
import LinkActions from './LinkActions';

/**
 * LinkCard - where a link leads: the page's name and address.
 *
 * @param {string}   url
 * @param {Function} [onEdit]
 * @param {Function} [onRemove]
 */
export default function LinkCard({ url, onEdit, onRemove }) {
  const { name, address, isPage, missing, openUrl } = useLinkTarget(url);
  const Icon = isPage ? PageIcon : LinkIcon;

  return (
    <div className="flex max-w-120 min-w-80 items-center gap-2.5 py-2 pr-2 pl-3">
      <Icon className="size-3.5 shrink-0 text-ink-muted" />
      <div className="min-w-0 flex-1" role="status">
        <p className={`min-h-5 truncate font-medium ${missing ? 'text-warning' : ''}`}>{name}</p>
        <p className="truncate text-xs text-ink-muted" title={address}>
          {address}
        </p>
      </div>
      <LinkActions openUrl={openUrl} onEdit={onEdit} onRemove={onRemove} />
    </div>
  );
}
