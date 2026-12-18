import type { PropsWithChildren } from 'react';

/**
 * A row that holds an editor and, last, its rail. It is also the box the rail measures itself
 * against, so a narrow panel never carries oversized buttons. The editor is always the first child
 * and the rail the last, whichever side the rail stands on: the side is paint, so the text is never
 * mounted again when it changes.
 */
export function EditorRailFrame({ children }: PropsWithChildren) {
    return <div data-part="editor-rail-frame">{children}</div>;
}
