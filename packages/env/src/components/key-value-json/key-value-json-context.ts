import type { Environment, Variable } from '@mandor/schema';
import type { CodeEditorHandle } from '@mandor/ui';
import { createContext, useContext, type RefObject } from 'react';

import type { KeyValueJsonState } from './useKeyValueJson.js';

/** What the text of the JSON view and its bar share: the text and its way to change, and the table it serves. */
export type KeyValueJsonContextValue = KeyValueJsonState & {
    /** The environment in force: the `{{var}}` of the text read their tone from it. */
    environment: Environment | undefined;
    /** Lays the text out in its editor; the bar never waits for it. */
    onFormat: () => void;
    /** Goes back to the table. */
    onClose: () => void;
    onVariablesChange: (variables: readonly Variable[]) => void;
    resource: string;
    table: string;
    /** What the table is a table of, for the name of the editor. */
    title: string;
};

export const KeyValueJsonContext = createContext<KeyValueJsonContextValue | undefined>(undefined);

/** The editor of the text, whose handle only the text holds and the bar runs through `onFormat`. */
export const KeyValueJsonEditorContext = createContext<RefObject<CodeEditorHandle | null> | null>(
    null,
);

/** The JSON view a part serves. A part without a view above it is a wiring mistake. */
export function useKeyValueJsonView(): KeyValueJsonContextValue {
    const view = useContext(KeyValueJsonContext);

    if (view === undefined) {
        throw new Error('KeyValueJsonText y KeyValueJsonActions fuera de KeyValueJson');
    }

    return view;
}

/** The handle of the editor of the text, which the view above holds from its first draw. */
export function useKeyValueJsonEditor(): RefObject<CodeEditorHandle | null> {
    const editor = useContext(KeyValueJsonEditorContext);

    if (editor === null) {
        throw new Error('KeyValueJsonText fuera de KeyValueJson');
    }

    return editor;
}
