import { parseCollectionItem, type SendableOf } from '@mandor/schema';
import { dropOriginState, shellStore } from '@mandor/shell';
import { editorAt, settleEditorRuntime } from '@mandor/ui/testing/editors-in';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useStore } from 'zustand';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RequestSections } from '../../../../src/renderer/features/requests/components/panel/RequestSections.js';
import { useRequestDraft } from '../../../../src/renderer/features/requests/components/panel/useRequestDraft.js';
import { requestsStore } from '../../../../src/renderer/features/requests/requests-store.js';
import { AppProviders } from '../../support/app-providers.js';
import { httpItemFrom } from '../../support/http-item.js';

const RESOURCE = 'mandor://local/events/item/one';
const MARK = 'Unfinished JSON: the last valid params are used';

const GET = httpItemFrom(
    parseCollectionItem({
        kind: 'request',
        method: 'GET',
        name: 'pedidos',
        query: [{ enabled: true, key: 'room', value: '1' }],
        url: 'http://localhost/pedidos',
    }),
);

const FORM = httpItemFrom(
    parseCollectionItem({
        body: { fields: [{ enabled: true, key: 'user', value: 'ana' }], type: 'urlencoded' },
        kind: 'request',
        method: 'POST',
        name: 'alta',
        url: 'http://localhost/alta',
    }),
);

/** What the panel does: it reads the request from the store and writes its edits there. */
function Owner() {
    const request = useStore(requestsStore, (state) => state.requests[RESOURCE]);
    const { edit } = useRequestDraft({ resource: RESOURCE }, request);

    if (request === undefined) {
        return null;
    }

    return (
        <RequestSections
            environment={undefined}
            onChange={edit}
            onVariablesChange={() => undefined}
            request={request}
            resource={RESOURCE}
        />
    );
}

function draw(request: SendableOf<'request'>): void {
    requestsStore.getState().setRequest(RESOURCE, request);
    render(<Owner />, { wrapper: AppProviders });
}

/** The mark inside the tab of a section, or nothing when the tab carries none. */
function markOf(section: RegExp | string): HTMLElement | null {
    return within(screen.getByRole('tab', { name: section })).queryByRole('img', { name: MARK });
}

beforeEach(() => {
    window.localStorage.clear();
});

afterEach(async () => {
    await settleEditorRuntime();
    cleanup();
    shellStore.getState().reset();
    requestsStore.getState().reset();
    dropOriginState();
    window.localStorage.clear();
});

describe('the mark of a JSON that is not finished, on the tab of its section', () => {
    it('stays on Params when the person leaves with the braces open, and goes when they close', async () => {
        draw(GET);

        expect(markOf(/^Params/u)).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));

        const editor = await editorAt(0);

        editor.typeOver('{"room": 1, "page": ');
        fireEvent.mouseDown(screen.getByRole('tab', { name: 'Headers' }));

        expect(markOf(/^Params/u)).toBeVisible();
        expect(screen.queryByRole('status')).toBeNull();

        fireEvent.mouseDown(screen.getByRole('tab', { name: /^Params/u }));
        (await editorAt(0)).typeOver('{"room": 1, "page": 2}');

        expect(markOf(/^Params/u)).toBeNull();
    });

    it('is no verdict of the request: nothing else changes, and nothing is blocked', async () => {
        draw(GET);

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"room": ');

        expect(screen.getByRole('tab', { name: 'Headers' })).toBeEnabled();
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('goes when somebody else changes the rows the text was written over', async () => {
        draw(GET);

        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"room": ');
        expect(markOf(/^Params/u)).toBeVisible();

        fireEvent.click(screen.getByRole('button', { name: 'View as table' }));
        fireEvent.click(screen.getByRole('checkbox', { name: 'Send this entry' }));

        expect(markOf(/^Params/u)).toBeNull();
    });

    it('marks the body, and not Params, when the half written JSON is that of an urlencoded body', async () => {
        draw(FORM);

        fireEvent.mouseDown(screen.getByRole('tab', { name: /^Body/u }));
        fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
        (await editorAt(0)).typeOver('{"user": ');
        fireEvent.mouseDown(screen.getByRole('tab', { name: /^Params/u }));

        expect(markOf(/^Body/u)).toBeVisible();
        expect(markOf(/^Params/u)).toBeNull();
    });
});
