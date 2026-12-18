import { useMessages } from '@mandor/i18n';
import { EditorRailProvider, type RailSide } from '@mandor/ui';
import { useCallback, useMemo, type PropsWithChildren } from 'react';

import { usePreferences } from './preferences-context.js';
import { openSettings } from './settings-dialog-store.js';

/** The sides a rail can stand on, by what the preference stores: nothing else is a side. */
const SIDE_OF_VALUE: Readonly<Record<string, RailSide>> = { left: 'left', right: 'right' };

/**
 * Tells every rail of the window which side the reader keeps them on, and gives the menu of a
 * rail its words and its two ways out: write the other side, or open the settings of the editor.
 * It stands inside the direction of the window because the words it hands over need the language.
 */
export function EditorRailPreferences({ children }: PropsWithChildren) {
    const { values, writePreference } = usePreferences();
    const message = useMessages('preferences');
    const side = SIDE_OF_VALUE[values['editor.railSide']] ?? 'right';
    const labels = useMemo(
        () => ({
            moveLeft: message('editorRailMoveLeft'),
            moveRight: message('editorRailMoveRight'),
            settings: message('editorRailSettings'),
        }),
        [message],
    );
    const onMove = useCallback(
        (to: RailSide) => {
            writePreference('editor.railSide', to);
        },
        [writePreference],
    );
    const onSettings = useCallback(() => {
        openSettings('general');
    }, []);

    return (
        <EditorRailProvider labels={labels} onMove={onMove} onSettings={onSettings} side={side}>
            {children}
        </EditorRailProvider>
    );
}
