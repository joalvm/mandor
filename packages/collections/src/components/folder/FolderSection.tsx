import type { IconComponent } from '@mandor/icons';
import { useLayoutEffect, type PropsWithChildren } from 'react';

import {
    folderSectionDeclarations,
    FolderSectionIdContext,
} from '../../folder-section-declarations.js';

type FolderSectionProps = PropsWithChildren<{ icon: IconComponent; id: string; label: string }>;

/**
 * One section of the tab of a folder, declared where the app writes its tree: its id, the words
 * of its strip, the glyph of its line in the menu of a row, and — inside — the body it draws.
 */
export function FolderSection({ children, icon, id, label }: FolderSectionProps) {
    useLayoutEffect(() => folderSectionDeclarations.declare({ icon, id, label }));

    return <FolderSectionIdContext value={id}>{children}</FolderSectionIdContext>;
}
