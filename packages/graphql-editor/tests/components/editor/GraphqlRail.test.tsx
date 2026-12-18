import { EditorRailRule } from '@mandor/ui';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { drawGraphqlEditor } from '../../support/draw-graphql-editor.js';

afterEach(cleanup);

/** GraphqlRail: the buttons beside the query, in the rail every editor has. */
describe('the buttons beside the query', () => {
    it('stand in the rail of the editor, with the way to lay the query out', () => {
        drawGraphqlEditor({ query: '{ a }', variables: '' });

        const rail = screen.getByRole('toolbar', { name: 'Editor actions' });

        expect(within(rail).getAllByRole('button')).toHaveLength(1);
        expect(within(rail).getByRole('button', { name: 'Beautify' })).toBeVisible();
    });

    it('put what the owner writes first, then the line, then the tool of every operation', () => {
        const onSend = vi.fn();

        drawGraphqlEditor(
            { query: '{ a }', variables: '' },
            {
                lead: (
                    <>
                        <button onClick={onSend} type="button">
                            Send it
                        </button>
                        <EditorRailRule />
                    </>
                ),
            },
        );

        const rail = screen.getByRole('toolbar', { name: 'Editor actions' });

        const [first, last] = within(rail).getAllByRole('button');

        expect(first).toHaveTextContent('Send it');
        expect(last).toHaveAccessibleName('Beautify');
        expect(first?.nextElementSibling).toHaveAttribute('data-part', 'editor-rail-rule');

        fireEvent.click(within(rail).getByRole('button', { name: 'Send it' }));

        expect(onSend).toHaveBeenCalledOnce();
    });
});
