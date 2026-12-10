import type { GraphqlBlock } from '@mandor/schema';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { drawGraphqlEditor } from '../../support/draw-graphql-editor.js';

afterEach(cleanup);

const TWO = 'query List { a } mutation Create { b }';

function open(): void {
    fireEvent.keyDown(screen.getByRole('combobox', { name: 'Operation' }), {
        code: 'ArrowDown',
        key: 'ArrowDown',
    });
}

describe('the choice of the operation of a graphql document', () => {
    it('is not there while the document has one operation or none: nothing to choose', () => {
        drawGraphqlEditor({ query: 'query List { a }', variables: '' });

        expect(screen.queryByRole('combobox', { name: 'Operation' })).toBeNull();
    });

    it('asks for a pick while the document has several and none was chosen', () => {
        drawGraphqlEditor({ query: TWO, variables: '' });

        expect(screen.getByRole('combobox', { name: 'Operation' })).toHaveTextContent(
            'Pick an operation',
        );
    });

    it('hands the block with the operation picked, the document as it was', () => {
        const onChange = vi.fn<(block: GraphqlBlock) => void>();

        drawGraphqlEditor({ operationName: 'List', query: TWO, variables: '{}' }, { onChange });
        open();
        fireEvent.click(screen.getByRole('option', { name: 'Create' }));

        expect(onChange).toHaveBeenCalledWith({
            operationName: 'Create',
            query: TWO,
            variables: '{}',
        });
    });

    it('shows a subscription but does not let it be picked, and says where it lives', () => {
        const onChange = vi.fn<(block: GraphqlBlock) => void>();

        drawGraphqlEditor(
            { operationName: 'List', query: `${TWO} subscription Ticks { c }`, variables: '' },
            { onChange },
        );
        open();

        const option = screen.getByRole('option', { name: /Ticks/ });

        expect(option).toHaveAttribute('aria-disabled', 'true');
        expect(option).toHaveTextContent('Mandor Realtime');

        fireEvent.click(option);

        expect(onChange).not.toHaveBeenCalled();
    });
});
