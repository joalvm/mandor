import type { Environment, RequestLine, Variable } from '@mandor/schema';
import { fireAndForget } from '@mandor/shell';
import type { CodeEditorHandle } from '@mandor/ui';
import { useRef, type PropsWithChildren } from 'react';

import { KeyValueJsonContext, KeyValueJsonEditorContext } from './key-value-json-context.js';
import { useKeyValueJson } from './useKeyValueJson.js';

type KeyValueJsonProps = PropsWithChildren<{
    /** The environment in force: the `{{var}}` of the text read their tone from it. */
    environment: Environment | undefined;
    /** The rows of the table, which are the truth: the text is what they say. */
    lines: readonly RequestLine[];
    /** Goes back to the table of rows. */
    onClose: () => void;
    /** Hears the rows the text says; the owner writes them where they live, at once. */
    onLinesChange: (lines: readonly RequestLine[]) => void;
    onVariablesChange: (variables: readonly Variable[]) => void;
    /** The resource the table belongs to: the text is kept with it while it stays open. */
    resource: string;
    /** Which table of the resource this is: a request has params and the fields of its body. */
    table: string;
    /** What the table is a table of, for the name of the editor. */
    title: string;
}>;

/**
 * The rows of a table of pairs read as one JSON object: the root of the view, which holds the
 * text and the way it writes the rows, and which the text and its bar read from. The parts are
 * its children, so an app puts the rail where its panel has room for it:
 * `<KeyValueJson><EditorRailFrame><KeyValueJsonText /><EditorRail><KeyValueJsonActions /></EditorRail></EditorRailFrame></KeyValueJson>`.
 */
export function KeyValueJson({
    children,
    environment,
    lines,
    onClose,
    onLinesChange,
    onVariablesChange,
    resource,
    table,
    title,
}: KeyValueJsonProps) {
    const editor = useRef<CodeEditorHandle>(null);
    const json = useKeyValueJson({ lines, onLinesChange, resource, table });

    return (
        <KeyValueJsonEditorContext value={editor}>
            <KeyValueJsonContext
                value={{
                    ...json,
                    environment,
                    onClose,
                    onFormat: () => {
                        // The layout is the editor's to run; the bar never waits for it.
                        fireAndForget(editor.current?.run('format'));
                    },
                    onVariablesChange,
                    resource,
                    table,
                    title,
                }}
            >
                {children}
            </KeyValueJsonContext>
        </KeyValueJsonEditorContext>
    );
}
