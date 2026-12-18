import type { RequestLine } from '@mandor/schema';
import { dropOriginState, shellStore } from '@mandor/shell';
import { editorAt, settleEditorRuntime } from '@mandor/ui/testing/editors-in';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RequestParams } from '../../../../src/renderer/features/requests/components/pairs/RequestParams.js';
import { AppProviders } from '../../support/app-providers.js';

const RESOURCE = 'mandor://local/events/item/one';

const QUERY: RequestLine[] = [
    { enabled: true, key: 'room', value: '1' },
    { enabled: true, key: 'limit', value: '{{limit}}' },
];

type OwnerProps = { initial?: RequestLine[] };

/** What the panel does: it holds the rows of the query and writes them as it is told. */
function Owner({ initial = QUERY }: OwnerProps) {
    const [lines, setLines] = useState(initial);

    return (
        <>
            <RequestParams
                environment={undefined}
                lines={lines}
                onChange={setLines}
                onVariablesChange={() => undefined}
                resource={RESOURCE}
                title="Params"
            />
            <pre aria-label="Rows">
                {lines
                    .map((line) => `${line.enabled ? '' : '// '}${line.key}=${line.value}`)
                    .join('|')}
            </pre>
        </>
    );
}

function rows(): string {
    return screen.getByLabelText('Rows').textContent;
}

function prefer(view: string): void {
    window.localStorage.setItem(
        'mandor.preferences',
        JSON.stringify({ 'editor.paramsView': view }),
    );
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

describe('the params of a request, as a table or as JSON', () => {
    it('open as the table the setting says, with a way to the JSON of the same rows', async () => {
        render(<Owner />, { wrapper: AppProviders });

        expect(screen.getAllByRole('textbox', { name: 'Key' })).toHaveLength(3);
        expect(document.querySelector('[data-part="request-section-body"]')).not.toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));

        const editor = await editorAt(0);

        expect(editor.text()).toBe('{\n    "room": 1,\n    "limit": "{{limit}}"\n}');
        expect(screen.getByRole('group', { name: 'Params as JSON' })).toBeVisible();
    });

    it('stand edge to edge in the card in JSON, with no padded section around them', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        await editorAt(0);

        expect(document.querySelector('[data-part="request-section-body"]')).toBeNull();
        expect(screen.getByRole('toolbar', { name: 'Editor actions' })).toBeVisible();
    });

    it('go back to the table from the rail, and the rows are the ones that were typed', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"room": 2, "page": "x"}');
        fireEvent.click(screen.getByRole('button', { name: 'View as table' }));

        expect(rows()).toBe('room=2|page=x');
        expect(screen.getAllByRole('textbox', { name: 'Key' })).toHaveLength(3);
    });

    it('write the rows as the JSON is typed, and say nothing in the rows while it cannot be read', async () => {
        render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));

        const editor = await editorAt(0);

        editor.typeOver('{"room": 2, "page": ');

        expect(rows()).toBe('room=1|limit={{limit}}');
        expect(screen.getByRole('status')).toHaveTextContent(
            'The JSON is incomplete. The last version that could be read is in use.',
        );

        editor.typeOver('{"room": 2, "page": 3}');

        expect(rows()).toBe('room=2|page=3');
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('keep the view while the request stays open, and the text with it', async () => {
        const first = render(<Owner />, { wrapper: AppProviders });

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"room": 1,   "limit": "{{limit}}"}');
        first.unmount();
        await settleEditorRuntime();

        render(<Owner />, { wrapper: AppProviders });

        expect((await editorAt(0)).text()).toBe('{"room": 1,   "limit": "{{limit}}"}');
    });

    it('open as JSON when the setting says so, until the person picks the table', async () => {
        prefer('json');

        const first = render(<Owner />, { wrapper: AppProviders });

        await editorAt(0);
        fireEvent.click(screen.getByRole('button', { name: 'View as table' }));
        first.unmount();
        await settleEditorRuntime();

        render(<Owner />, { wrapper: AppProviders });

        expect(screen.getAllByRole('textbox', { name: 'Key' })).toHaveLength(3);
        expect(screen.queryByRole('group', { name: 'Params as JSON' })).toBeNull();
    });

    it('open as the table when the setting holds nothing a view is called', () => {
        prefer('columns');

        render(<Owner />, { wrapper: AppProviders });

        expect(screen.getAllByRole('textbox', { name: 'Key' })).toHaveLength(3);
    });
});
