import { useMessages } from '@mandor/i18n';
import { EditorRail, EditorRailFrame } from '@mandor/ui';

import { KeyValueJsonActions } from './KeyValueJsonActions.js';
import { KeyValueJsonText } from './KeyValueJsonText.js';

/**
 * The text of the JSON view with the bar of its actions beside it, for the place an app has room
 * for both: the frame the params of a request and those of a connection are given. It stands
 * inside `KeyValueJson`, which holds the rows the two read from.
 */
export function KeyValueJsonFrame() {
    const words = useMessages('editor');

    return (
        <EditorRailFrame>
            <KeyValueJsonText />
            <EditorRail label={words('rail')}>
                <KeyValueJsonActions />
            </EditorRail>
        </EditorRailFrame>
    );
}
