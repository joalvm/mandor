import { useMessages } from '@mandor/i18n';
import { EditorRailButton, EditorRailPalette } from '@mandor/ui';

import { useKeyValueJsonView } from './key-value-json-context.js';
import { KEY_VALUE_NESTING, KEY_VALUE_NESTINGS, nestingOf } from './key-value-nestings.js';

/** The style the objects of the rows are written in, which only a row inside an object has any use for. */
function KeyValueJsonNesting() {
    const messages = useMessages('environment');
    const view = useKeyValueJsonView();

    if (!view.nested) {
        return null;
    }

    return (
        <EditorRailPalette
            detail={messages(KEY_VALUE_NESTING[view.nesting].label)}
            groups={[
                {
                    label: messages('keyValueNesting'),
                    options: KEY_VALUE_NESTINGS.map((nesting) => ({
                        icon: KEY_VALUE_NESTING[nesting].icon,
                        label: messages(KEY_VALUE_NESTING[nesting].label),
                        note: KEY_VALUE_NESTING[nesting].example,
                        value: nesting,
                    })),
                },
            ]}
            icon={KEY_VALUE_NESTING[view.nesting].icon}
            label={messages('keyValueNesting')}
            onValueChange={(value) => {
                const next = nestingOf(value);

                if (next !== undefined) {
                    view.onNestingChange(next);
                }
            }}
            value={view.nesting}
        />
    );
}

/**
 * What can be done to the JSON view of a table: go back to the rows, lay the text out, and, when
 * a row sits inside an object, say how the object is written in the key. The buttons of the rail
 * of the editor, so it goes inside the rail an app puts beside the text.
 */
export function KeyValueJsonActions() {
    const messages = useMessages('environment');
    const words = useMessages('editor');
    const view = useKeyValueJsonView();

    return (
        <>
            <EditorRailButton
                icon="table"
                label={messages('keyValueRows')}
                onClick={view.onClose}
            />
            <EditorRailButton icon="format" label={words('format')} onClick={view.onFormat} />
            <KeyValueJsonNesting />
        </>
    );
}
