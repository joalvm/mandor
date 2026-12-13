import { MessagesProvider } from '@mandor/i18n';
import {
    GRAPHQL_REQUEST_ITEM_KIND,
    graphqlRequestItemSchema,
    REQUEST_ITEM_KIND,
    requestItemSchema,
    type SendableItem,
} from '@mandor/schema';
import { TooltipProvider } from '@mandor/ui';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RequestMethod } from '../../../../src/renderer/features/requests/components/bar/RequestMethod.js';

afterEach(cleanup);

function http(method: string): SendableItem {
    return {
        ...requestItemSchema.parse({ method, name: 'Pedidos' }),
        kind: REQUEST_ITEM_KIND,
    };
}

function draw(request: SendableItem, onMethod: (method: string) => void = () => undefined): void {
    render(
        <MessagesProvider preferences={{ language: 'en' }}>
            <TooltipProvider>
                <RequestMethod onMethod={onMethod} request={request} />
            </TooltipProvider>
        </MessagesProvider>,
    );
}

describe('the method of a request', () => {
    it('names the method of a request of HTTP', () => {
        draw(http('GET'));

        expect(screen.getByRole('button', { name: 'Method GET' })).toBeVisible();
    });

    it('writes the method the picker chose', async () => {
        const onMethod = vi.fn();

        draw(http('GET'), onMethod);

        // Radix opens the menu on pointerdown of its trigger, and runs the line on click.
        fireEvent.pointerDown(screen.getByRole('button', { name: 'Method GET' }), {
            button: 0,
            ctrlKey: false,
        });
        fireEvent.click(await screen.findByRole('menuitem', { name: 'POST' }));

        expect(onMethod).toHaveBeenCalledWith('POST');
    });

    it('a method the picker does not list keeps its place in the list', () => {
        draw(http('BREW'));

        expect(screen.getByRole('button', { name: 'Method BREW' })).toHaveTextContent('BREW');
    });

    /** A GraphQL operation always leaves as a POST: there is nothing to choose. */
    it('offers no method to a GraphQL request', () => {
        draw({
            ...graphqlRequestItemSchema.parse({ name: 'Pedidos' }),
            kind: GRAPHQL_REQUEST_ITEM_KIND,
        });

        expect(screen.queryByRole('button', { name: /^Method/ })).toBeNull();
    });
});
