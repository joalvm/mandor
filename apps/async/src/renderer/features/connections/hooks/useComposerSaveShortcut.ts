import type { ErrorCode } from '@mandor/ipc';
import { fireAndForget } from '@mandor/shell';
import type { KeyboardEvent } from 'react';

import { saveComposed } from '../lib/composed-item.js';

type ComposerSaveShortcutOptions = {
    connectionId: string;
    onError: (code: ErrorCode) => void;
};

/**
 * Ctrl+S anywhere on the connection panel puts what the composer holds back into the event or
 * operation it came from. The composer composes a file of the collection, and the save is what
 * puts the two back together; a connection composing nothing has nothing to save and lets the
 * key through.
 */
export function useComposerSaveShortcut({ connectionId, onError }: ComposerSaveShortcutOptions) {
    return (keyEvent: KeyboardEvent<HTMLDivElement>): void => {
        if (keyEvent.key.toLowerCase() !== 's' || (!keyEvent.ctrlKey && !keyEvent.metaKey)) {
            return;
        }

        keyEvent.preventDefault();
        fireAndForget(
            saveComposed(connectionId).then((code: ErrorCode | null) => {
                if (code !== null) {
                    onError(code);
                }
            }),
        );
    };
}
