import { MessagesProvider } from '@mandor/i18n';
import type { GraphqlBlock } from '@mandor/schema';
import { TooltipProvider } from '@mandor/ui';
import { editorAt } from '@mandor/ui/testing/editors-in';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GraphqlOperation } from '../../../src/components/editor/GraphqlOperation.js';
import { NO_FACTS } from '../../support/draw-graphql-editor.js';

afterEach(cleanup);

const TWO = 'query A { a } query B { b }';

/** What an editor whose server has never been asked is handed. */
const NO_GRAPHQL_SCHEMA = { facts: NO_FACTS, refresh: () => undefined };

function draw(
    block: GraphqlBlock,
    onChange: (block: GraphqlBlock) => void,
    lead?: ReactNode,
): void {
    render(
        <MessagesProvider preferences={{ language: 'en' }}>
            <TooltipProvider>
                <GraphqlOperation
                    block={block}
                    modelKey="r1"
                    onChange={onChange}
                    schema={NO_GRAPHQL_SCHEMA}
                    variables={{ variablesOf: () => [] }}
                >
                    {lead}
                </GraphqlOperation>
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

        const button = screen.getByRole('button', { name: 'Documentation' });

        expect(button).toHaveAttribute('aria-pressed', 'true');

        fireEvent.click(button);

        expect(screen.queryByRole('region', { name: 'Documentation' })).toBeNull();
        expect(button).toHaveAttribute('aria-pressed', 'false');
    });

    it('puts what its owner brings first in the buttons beside the query', () => {
        draw({ query: TWO, variables: '' }, vi.fn(), <button type="button">Send it</button>);

        const rail = screen.getByRole('toolbar', { name: 'Editor actions' });

        expect(within(rail).getAllByRole('button').at(0)).toHaveTextContent('Send it');
    });
});
