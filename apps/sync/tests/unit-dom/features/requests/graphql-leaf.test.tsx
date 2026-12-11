import { CollectionSidebar, collectionStore, itemLeaf } from '@mandor/collections';
import { GraphqlIcon } from '@mandor/icons';
import { success } from '@mandor/ipc';
import { GRAPHQL_REQUEST_ITEM_KIND, type CollectionNode } from '@mandor/schema';
import { shellStore } from '@mandor/shell';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GraphqlItemKind } from '../../../../src/renderer/features/requests/GraphqlItemKind.js';
import { AppProviders } from '../../support/app-providers.js';

const NODES: CollectionNode[] = [
    {
        itemKind: GRAPHQL_REQUEST_ITEM_KIND,
        kind: 'item',
        mark: 'GQL',
        name: 'pedidos',
        path: 'pedidos',
        tags: [],
    },
];

describe('the GraphQL request leaf in the collection (GraphqlItemKind, RequestItemParts)', () => {
    let unregister: () => void;

    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(window.mandor.collections, 'tree').mockResolvedValue(success(NODES));
        collectionStore.getState().reset();
        collectionStore.getState().setNodes(NODES);
        shellStore.getState().reset();
        shellStore.getState().setOrigins([{ id: 'local', name: 'Local', kind: 'local' }]);
        shellStore.setState({ activeOriginId: 'local', activeWorkspaceId: 'personal' });
        unregister = render(<GraphqlItemKind />, { wrapper: AppProviders }).unmount;
    });

    afterEach(() => {
        // The window goes first: resetting a store under a mounted tree is an update outside act.
        cleanup();

        unregister();
        collectionStore.getState().reset();
        shellStore.getState().reset();
    });

    it('wears GQL where a request of HTTP wears its method', async () => {
        render(<CollectionSidebar />, { wrapper: AppProviders });

        expect(await screen.findByRole('treeitem', { name: 'pedidos' })).toBeInTheDocument();
        expect(screen.getByText('GQL')).toHaveAttribute('data-method', 'GQL');
    });

    it('gives the kind the glyph of GraphQL and its own way to be created', () => {
        expect(itemLeaf(GRAPHQL_REQUEST_ITEM_KIND)?.component).toBe(GraphqlIcon);
        expect(itemLeaf(GRAPHQL_REQUEST_ITEM_KIND)?.newLabel).toBe('requests:newGraphqlRequest');
    });
});
