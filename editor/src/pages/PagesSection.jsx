// editor/src/pages/PagesSection.jsx

import { useOutletContext } from 'react-router-dom';
import { usePageTree } from '@/hooks/usePageTree';
import MillerColumn from '@/components/page-tree/MillerColumn';
import CompositionEditor from '@/pages/CompositionEditor';

export default function PagesSection() {
  const { pagesCollapsed } = useOutletContext();

  const {
    pageMap,
    selectedPage,
    items,
    headerPage,
    headerParent,
    navigateToPage,
    navigateToRoot,
    goUp,
  } = usePageTree();

  return (
    <div className="flex flex-col flex-1 overflow-hidden">

      <div className="flex flex-1 overflow-hidden">
        {!pagesCollapsed && (
          <MillerColumn
            items={items}
            header={headerPage}
            parent={headerParent}
            selectedId={selectedPage?.id}
            onItemClick={navigateToPage}
            onBack={goUp}
          />
        )}
        <CompositionEditor
          kind="page"
          selectedPage={selectedPage}
          pageMap={pageMap}
          onNavigate={navigateToPage}
          onRootClick={navigateToRoot}
        />
      </div>
    </div>
  );
}