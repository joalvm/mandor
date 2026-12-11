import { itemResource } from '@mandor/collections';
import { GRAPHQL_REQUEST_ITEM_KIND, REQUEST_ITEM_KIND } from '@mandor/schema';
import { shellStore } from '@mandor/shell';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RequestKindSwitch } from '../../../../src/renderer/features/requests/components/bar/RequestKindSwitch.js';
import { looseResource } from '../../../../src/renderer/features/requests/lib/loose-resource.js';
import { requestsStore } from '../../../../src/renderer/features/requests/requests-store.js';
import { AppProviders } from '../../support/app-providers.js';
import { httpItem } from '../../support/http-item.js';

const LOOSE = looseResource('Local', 'local', 'a1b2');

function renderSwitch(resource: string): void {
    render(<RequestKindSwitch kind={REQUEST_ITEM_KIND} resource={resource} />, {
        wrapper: AppProviders,
    });
}

beforeEach(() => {
    requestsStore.getState().reset();
    shellStore.getState().reset();
});

afterEach(() => {
    // The window goes first: resetting a store under a mounted tree is an update outside act.
    cleanup();
    requestsStore.getState().reset();
    shellStore.getState().reset();
});

describe('the kind at the head of the trail (RequestKindSwitch, one RequestKindItem per kind)', () => {
    it('lets a request saved nowhere change between HTTP and GraphQL', async () => {
        requestsStore.getState().setRequest(LOOSE, httpItem({ name: 'Orders' }));
        renderSwitch(LOOSE);

        fireEvent.pointerDown(screen.getByRole('button', { name: 'Request type' }), {
            button: 0,
            ctrlKey: false,
        });

        expect(await screen.findByRole('menuitem', { name: 'HTTP request' })).toBeVisible();

        fireEvent.click(screen.getByRole('menuitem', { name: 'GraphQL request' }));

        await waitFor(() => {
            expect(requestsStore.getState().requests[LOOSE]?.kind).toBe(GRAPHQL_REQUEST_ITEM_KIND);
        });
    });

    it('is only the glyph of the kind in a request of the collection, which keeps its kind', () => {
        renderSwitch(itemResource('Local', 'local', 'pedidos/listar'));

        expect(screen.queryByRole('button', { name: 'Request type' })).toBeNull();
        expect(document.querySelector('svg')).not.toBeNull();
    });
});
