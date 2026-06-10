// editor/src/pages/PagesSection.jsx

import { useOutletContext } from 'react-router-dom';
import { usePageTree } from '@/hooks/usePageTree';
import MillerColumns from '@/components/page-tree/MillerColumns';
import Breadcrumb from '@/components/page-tree/Breadcrumb';
import PageEditor from '@/pages/PageEditor';

export default function PagesSection() {
  const { pagesCollapsed } = useOutletContext();

  const {
    pageMap,
    selectedPage,
    leftItems,
    rightItems,
    selectedLeft,
    selectedRight,
    handleLeftClick,
    handleRightClick,
    navigateToPage,
    navigateToRoot,
  } = usePageTree();

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      <Breadcrumb
        selectedPage={selectedPage}
        pageMap={pageMap}
        onNavigate={navigateToPage}
        onRootClick={navigateToRoot}
      />

      <div className="flex flex-1 overflow-hidden">
        {!pagesCollapsed && (
          <MillerColumns
            leftItems={leftItems}
            rightItems={rightItems}
            selectedLeft={selectedLeft}
            selectedRight={selectedRight}
            onLeftClick={handleLeftClick}
            onRightClick={handleRightClick}
          />
        )}
        <PageEditor />
      </div>
    </div>
  );
}