import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { drawGraphqlEditor } from '../../support/draw-graphql-editor.js';

afterEach(cleanup);

const TWO = 'query A { a } query B { b }';

function editorCount(): number {
    return document.querySelectorAll('[data-part="graphql-editor"] [data-part="code-editor"]')
        .length;
}

describe('the editor of a graphql operation', () => {
    it('writes the query and its variables in two editors of the app, split in two', async () => {
        drawGraphqlEditor({ query: '{ a }', variables: '' });

        await waitFor(() => {
            expect(editorCount()).toBe(2);
        });
        expect(
            screen.getByRole('separator', { name: 'Resize the query and the variables' }),
        ).toBeVisible();
    });

    it('says the syntax error above the editors and keeps them alive', async () => {
        drawGraphqlEditor({ query: 'query {', variables: '' });

        expect(screen.getByText(/Syntax Error/)).toBeVisible();
        await waitFor(() => {
            expect(editorCount()).toBe(2);
        });
    });

    it('says nothing about syntax while there is no query yet', () => {
        drawGraphqlEditor({ query: '', variables: '' });

        expect(screen.queryByText(/Syntax Error/)).toBeNull();
    });

    it('offers no operation to choose while the query does not parse', () => {
        drawGraphqlEditor({ query: `${TWO} query {`, variables: '' });

        expect(screen.queryByRole('combobox', { name: 'Operation' })).toBeNull();
    });
});
