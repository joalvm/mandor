import type { RequestBody } from '@mandor/schema';
import { dropOriginState, shellStore } from '@mandor/shell';
import { editorAt, settleEditorRuntime } from '@mandor/ui/testing/editors-in';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RequestBodyEditor } from '../../../../src/renderer/features/requests/components/body/RequestBodyEditor.js';
import { AppProviders } from '../../support/app-providers.js';

const RESOURCE = 'mandor://local/events/item/one';

const FIELDS: RequestBody = {
    fields: [
        { enabled: true, key: 'user', value: 'ana' },
        { enabled: true, key: 'tag', value: 'a' },
        { enabled: true, key: 'tag', value: 'b' },
    ],
    type: 'urlencoded',
};

/** What the panel does: it holds the body of the request and writes it as it is told. */
function Owner({ initial = FIELDS }: { initial?: RequestBody }) {
    const [body, setBody] = useState(initial);

    return (
        <>
            <RequestBodyEditor
                body={body}
                environment={undefined}
                modelKey={RESOURCE}
                onChange={setBody}
                onVariablesChange={() => undefined}
            />
            <pre aria-label="Body">
                {body.type === 'urlencoded'
                    ? body.fields.map((field) => `${field.key}=${field.value}`).join('|')
                    : body.type}
            </pre>
        </>
    );
}

function written(): string {
    return screen.getByLabelText('Body').textContent;
}

beforeEach(() => {
    window.localStorage.clear();
});

afterEach(async () => {
    await settleEditorRuntime();
    cleanup();
    shellStore.getState().reset();
    dropOriginState();
    window.localStorage.clear();
});

describe('the urlencoded body, UrlencodedBody, as a table or as JSON', () => {
    it('opens as the table the setting says, with a way to the JSON of the same fields', async () => {
        render(<Owner />, { wrapper: AppProviders });

        expect(screen.getAllByRole('textbox', { name: 'Key' })).toHaveLength(4);
        expect(screen.queryByRole('button', { name: 'View as table' })).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));

        expect((await editorAt(0)).text()).toBe('{\n    "user": "ana",\n    "tag": ["a", "b"]\n}');
    });

    it('keeps the table in the BodyFields that scroll, and the JSON edge to edge without them', async () => {
        render(<Owner />, { wrapper: AppProviders });

        const fields = '[data-part="request-body-fields"]';

        expect(document.querySelector(fields)).not.toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        await editorAt(0);

        expect(document.querySelector(fields)).toBeNull();
    });

    it('puts the way back to the table in the rail of the body: one bar, never two', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        await editorAt(0);

        const rails = screen.getAllByRole('toolbar', { name: 'Editor actions' });

        expect(rails).toHaveLength(1);
        expect(
            within(rails[0] ?? document.body).getByRole('button', { name: 'Body type' }),
        ).toBeVisible();
        expect(
            within(rails[0] ?? document.body).getByRole('button', { name: 'View as table' }),
        ).toBeVisible();
        expect(
            within(rails[0] ?? document.body).getByRole('button', { name: 'Format' }),
        ).toBeVisible();
    });

    it('writes the fields of the body as the JSON is typed, a list being a field repeated', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"q": "x y", "n": [1, 2], "f": {"a": 1}}');

        expect(written()).toBe('q=x y|n=1|n=2|f[a]=1');
    });

    it('holds a half written text without touching the fields, and the text is still there on return', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"user": "bea", "tag": ');

        expect(written()).toBe('user=ana|tag=a|tag=b');
        expect(screen.getByRole('status')).toHaveTextContent('The JSON is incomplete');
    });

    it('is its own view, apart from that of the params of the same request', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        await editorAt(0);
        fireEvent.click(screen.getByRole('button', { name: 'View as table' }));

        expect(screen.getAllByRole('textbox', { name: 'Key' })).toHaveLength(4);
        expect(shellStore.getState().sections[`${RESOURCE} urlencoded-view`]).toBe('rows');
        expect(shellStore.getState().sections[`${RESOURCE} params-view`]).toBeUndefined();
    });

    it('leaves a body that is not a table with no way to JSON', () => {
        render(<Owner initial={{ content: '', type: 'json' }} />, { wrapper: AppProviders });

        expect(screen.queryByRole('button', { name: 'View as JSON' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'View as table' })).toBeNull();
    });
});
