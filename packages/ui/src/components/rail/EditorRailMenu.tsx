import type { ReactElement } from 'react';

import { ContextMenu } from '../menu/ContextMenu.js';
import { ContextMenuContent } from '../menu/ContextMenuContent.js';
import { ContextMenuItem } from '../menu/ContextMenuItem.js';
import { ContextMenuTrigger } from '../menu/ContextMenuTrigger.js';
import { useEditorRailSetup, type EditorRailSetup } from './rail-context.js';

type EditorRailMenuProps = { children: ReactElement };

type MenuLinesProps = { setup: EditorRailSetup };

/** The side the bar can go to, and the words that say so. */
function MoveLine({ setup }: MenuLinesProps) {
    const { labels, onMove, side } = setup;
    const toLeft = side === 'right';

    return (
        <ContextMenuItem
            onSelect={() => {
                onMove(toLeft ? 'left' : 'right');
            }}
        >
            {toLeft ? labels.moveLeft : labels.moveRight}
        </ContextMenuItem>
    );
}

/**
 * The menu of the rail, opened at the pointer over it: move it to the other side, or go to the
 * settings of the editor. It wraps the rail, which is the surface that opens it. Without a
 * provider there is nothing to move or open, and the rail is drawn alone.
 */
export function EditorRailMenu({ children }: EditorRailMenuProps) {
    const setup = useEditorRailSetup();

    if (setup === null) {
        return children;
    }

    return (
        <ContextMenu>
            <ContextMenuTrigger>{children}</ContextMenuTrigger>
            <ContextMenuContent>
                <MoveLine setup={setup} />
                <ContextMenuItem onSelect={setup.onSettings}>
                    {setup.labels.settings}
                </ContextMenuItem>
            </ContextMenuContent>
        </ContextMenu>
    );
}
