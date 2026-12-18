import type { PropsWithChildren } from 'react';

import { EditorRailProvider, type RailSide } from '../../../src/index.js';

const LABELS = { moveLeft: 'Move left', moveRight: 'Move right', settings: 'Editor settings' };

/** A window that keeps its rails on the given side and answers nothing when its menu is used. */
export function OnSide({ children, side }: PropsWithChildren<{ side: RailSide }>) {
    return (
        <EditorRailProvider
            labels={LABELS}
            onMove={() => undefined}
            onSettings={() => undefined}
            side={side}
        >
            {children}
        </EditorRailProvider>
    );
}
