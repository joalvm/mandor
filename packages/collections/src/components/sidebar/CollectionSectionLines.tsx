import type { CollectionNode } from '@mandor/schema';
import { useDeclaredList } from '@mandor/shell';
import { MenuItem, MenuSeparator } from '@mandor/ui';

import { folderSectionDeclarations } from '../../folder-section-declarations.js';
import { isGroup } from '../../lib/group-nodes.js';
import { openFolderTab } from '../../lib/open-folder-tab.js';

type CollectionSectionLinesProps = { node: CollectionNode; workspaceId: string };

/**
 * One line of the menu of a collection or a folder per section its tab shows, in the order the
 * app declared them: each opens the tab on its own section, so the reader goes straight to the
 * docs, the variables or the scripts instead of to a tab and then a strip. An item has no tab of
 * this kind, and offers none.
 */
export function CollectionSectionLines({ node, workspaceId }: CollectionSectionLinesProps) {
    const sections = useDeclaredList(folderSectionDeclarations);

    if (!isGroup(node) || sections.length === 0) {
        return null;
    }

    return (
        <>
            {sections.map((section) => {
                const Glyph = section.icon;

                return (
                    <MenuItem
                        key={section.id}
                        onSelect={() => {
                            openFolderTab(workspaceId, node.path, section.id);
                        }}
                    >
                        <Glyph />
                        {section.label}
                    </MenuItem>
                );
            })}
            <MenuSeparator />
        </>
    );
}
