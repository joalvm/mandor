import { useMessages, useEditorIssueMessage } from '@mandor/i18n';
import { CodeEditor, StatusText, type EditorOptions } from '@mandor/ui';
import { useMemo } from 'react';

import { useEditorVariables } from '../../hooks/useEditorVariables.js';
import { objectCheckOf } from './key-value-json-check.js';
import { useKeyValueJsonEditor, useKeyValueJsonView } from './key-value-json-context.js';

/** The line under the text while it cannot be read: the rows are those of the last text that could. */
function KeyValueJsonUnread({ unread }: { unread: boolean }) {
    const messages = useMessages('environment');

    if (!unread) {
        return null;
    }

    return (
        <div data-part="key-value-json-unread">
            <StatusText>{messages('keyValueJsonUnread')}</StatusText>
        </div>
    );
}

/**
 * The text of the JSON view: one editor of JSON with comments, which says the rows as an object.
 * Typing writes the rows while the text reads, and a half written text leaves them where they were
 * and waits, under a line that says so, for the rest of the text.
 */
export function KeyValueJsonText() {
    const messages = useMessages('environment');
    const issueMessage = useEditorIssueMessage();
    const view = useKeyValueJsonView();
    const editor = useKeyValueJsonEditor();
    const variables = useEditorVariables({
        environment: view.environment,
        onVariablesChange: view.onVariablesChange,
    });
    const objectMessage = messages('keyValueJsonObject');
    const offRowMessage = messages('keyValueJsonOffRow');
    /** The editor compares these by identity: a new object each render would rebuild it. */
    const options = useMemo<EditorOptions>(
        () => ({
            check: objectCheckOf(view.nesting, { object: objectMessage, offRow: offRowMessage }),
            trailingCommas: 'ignored',
            translate: issueMessage,
            variables: variables.editor,
            wordWrap: 'on',
        }),
        [issueMessage, objectMessage, offRowMessage, variables.editor, view.nesting],
    );

    return (
        <div data-part="key-value-json">
            <CodeEditor
                labels={{ editor: messages('keyValueJsonLabel', { title: view.title }) }}
                language="jsonc"
                modelKey={`${view.resource}-${view.table}-json`}
                onValueChange={view.onTextChange}
                options={options}
                ref={editor}
                value={view.text}
            />
            {variables.popover}
            <KeyValueJsonUnread unread={view.unread} />
        </div>
    );
}
