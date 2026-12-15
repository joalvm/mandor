import { MessagesProvider } from '@mandor/i18n';
import type { GraphqlBlock } from '@mandor/schema';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RequestRunName } from '../../../../../../src/renderer/features/requests/components/bar/RequestRunName.js';
import { GRAPHQL_RUN_NAME, lazyLoaded } from '../../../../support/lazy-loaded.js';

afterEach(cleanup);

const ORDERS: GraphqlBlock = {
    operationName: 'Create',
    query: 'query List { a }\nmutation Create { b }',
    variables: '',
};

const USERS: GraphqlBlock = {
    operationName: 'Remove',
    query: 'query Find { c }\nmutation Remove { d }',
    variables: '',
};

function named(operation: GraphqlBlock | undefined, owner: string) {
    return (
        <MessagesProvider preferences={{ language: 'en' }}>
            <RequestRunName operation={operation} owner={owner} />
        </MessagesProvider>
    );
}

describe('the name of the operation a request runs', () => {
    it('is drawn once its library has loaded', async () => {
        render(named(ORDERS, 'orders'));
        await lazyLoaded(GRAPHQL_RUN_NAME);

        expect(await screen.findByRole('note', { name: 'Runs Create' })).toBeVisible();
    });

    it('is of the request in front at once, never of the one before', async () => {
        const { rerender } = render(named(ORDERS, 'orders'));

        await lazyLoaded(GRAPHQL_RUN_NAME);
        await screen.findByRole('note', { name: 'Runs Create' });
        rerender(named(USERS, 'users'));

        expect(screen.getByRole('note', { name: 'Runs Remove' })).toBeVisible();
    });

    it('is gone when the request in front is one of HTTP', async () => {
        const { container, rerender } = render(named(ORDERS, 'orders'));

        await lazyLoaded(GRAPHQL_RUN_NAME);
        await screen.findByRole('note', { name: 'Runs Create' });
        rerender(named(undefined, 'ping'));

        expect(container).toBeEmptyDOMElement();
    });
});
