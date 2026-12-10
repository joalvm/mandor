import { MessagesProvider } from '@mandor/i18n';
import type { RequestBody, RequestBodyOf } from '@mandor/schema';
import { TooltipProvider } from '@mandor/ui';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GraphqlRequestBody } from '../../../../src/renderer/features/requests/components/body/GraphqlRequestBody.js';
import { NO_GRAPHQL_SCHEMA } from '../../support/no-graphql-schema.js';

afterEach(cleanup);

const TWO = 'query A { a } query B { b }';

function draw(body: RequestBodyOf<'graphql'>, onChange: (body: RequestBody) => void): void {
    render(
        <MessagesProvider preferences={{ language: 'en' }}>
            <TooltipProvider>
                <GraphqlRequestBody
                    body={body}
                    modelKey="r1"
                    onChange={onChange}
                    schema={NO_GRAPHQL_SCHEMA}
                    variables={{ variablesOf: () => [] }}
                />
            </TooltipProvider>
        </MessagesProvider>,
    );
}

describe('the graphql body of a request', () => {
    it('takes back what the editor writes as a graphql body', () => {
        const onChange = vi.fn<(body: RequestBody) => void>();

        draw({ operationName: 'A', query: TWO, type: 'graphql', variables: '{}' }, onChange);
        fireEvent.keyDown(screen.getByRole('combobox', { name: 'Operation' }), {
            code: 'ArrowDown',
            key: 'ArrowDown',
        });
        fireEvent.click(screen.getByRole('option', { name: 'B' }));

        expect(onChange).toHaveBeenCalledWith({
            operationName: 'B',
            query: TWO,
            type: 'graphql',
            variables: '{}',
        });
    });
});
