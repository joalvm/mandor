import { MessagesProvider } from '@mandor/i18n';
import type { GraphqlBlock } from '@mandor/schema';
import { TooltipProvider } from '@mandor/ui';
import { editorAt } from '@mandor/ui/testing/editors-in';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GraphqlOperation } from '../../../../src/renderer/features/requests/components/panel/GraphqlOperation.js';
import { NO_GRAPHQL_SCHEMA } from '../../support/no-graphql-schema.js';

afterEach(cleanup);

const TWO = 'query A { a } query B { b }';

function draw(block: GraphqlBlock, onChange: (block: GraphqlBlock) => void): void {
    render(
        <MessagesProvider preferences={{ language: 'en' }}>
            <TooltipProvider>
                <GraphqlOperation
                    block={block}
                    modelKey="r1"
                    onChange={onChange}
                    schema={NO_GRAPHQL_SCHEMA}
                    variables={{ variablesOf: () => [] }}
                />
            </TooltipProvider>
        </MessagesProvider>,
    );
}

describe('the operation of a GraphQL request', () => {
    it('hands back the block it edits, and says nothing of how it is sent', async () => {
        const onChange = vi.fn<(block: GraphqlBlock) => void>();

        draw({ operationName: 'A', query: TWO, variables: '{}' }, onChange);
        (await editorAt(0)).click(TWO.indexOf('b }'));

        expect(onChange).toHaveBeenLastCalledWith({
            operationName: 'B',
            query: TWO,
            variables: '{}',
        });
    });

    /** As Postman: with no schema yet, the documentation waits open on the ways to one. */
    it('waits for a schema with the documentation open beside the editor, and folds it', () => {
        draw({ query: TWO, variables: '' }, vi.fn());

        const docs = screen.getByRole('region', { name: 'Documentation' });

        expect(within(docs).getByRole('button', { name: 'Fetch schema' })).toBeVisible();

        fireEvent.click(within(docs).getByRole('button', { name: 'Hide documentation' }));

        expect(screen.queryByRole('region', { name: 'Documentation' })).toBeNull();
        expect(screen.getByRole('button', { name: 'Documentation' })).toBeVisible();
    });
});
