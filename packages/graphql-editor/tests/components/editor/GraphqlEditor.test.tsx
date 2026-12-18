import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { drawGraphqlEditor } from '../../support/draw-graphql-editor.js';

afterEach(cleanup);

function editorCount(): number {
    return document.querySelectorAll('[data-part="graphql-editor"] [data-part="code-editor"]')
        .length;
}

describe('the editor of a graphql operation', () => {
    it('writes the query in an editor of the app, with no line above it', async () => {
        drawGraphqlEditor({ query: '{ a }', variables: '' });

        await waitFor(() => {
            expect(editorCount()).toBe(1);
        });
        expect(document.querySelector('[data-part="graphql-editor-header"]')).toBeNull();
    });

    /** The error is marked inside the editor, where it breaks; nothing above it repeats it. */
    it('keeps the editor alive on a query that does not parse', async () => {
        drawGraphqlEditor({ query: 'query {', variables: '' });

        await waitFor(() => {
            expect(editorCount()).toBe(1);
        });
    });

    /** The rail is the height of everything it acts on: the query, its variables and the docs. */
    it('stands the rail last in one frame, beside the editors and the documentation', () => {
        drawGraphqlEditor({ query: '{ a }', variables: '' });

        const frame = document.querySelector(
            '[data-part="graphql-editor"] > [data-part="editor-rail-frame"]',
        );

        expect(frame?.firstElementChild).toHaveAttribute('data-part', 'split-pane');
        expect(frame?.lastElementChild).toBe(
            screen.getByRole('toolbar', { name: 'Editor actions' }),
        );
    });

    it('opens the documentation on the edge opposite to the rail, wherever the rail stands', async () => {
        drawGraphqlEditor({ query: '{ a }', variables: '' });
        fireEvent.click(screen.getByRole('button', { name: 'Documentation' }));

        const split = document.querySelector(
            '[data-part="graphql-editor"] [data-part="split-pane"]',
        );

        expect(split).not.toHaveAttribute('data-lead');

        fireEvent.contextMenu(screen.getByRole('toolbar', { name: 'Editor actions' }));
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Move left' }));

        expect(split).toHaveAttribute('data-lead', 'end');
    });

    it('keeps the query in the same editor when the rail changes side or the docs open', async () => {
        drawGraphqlEditor({ query: '{ a }', variables: '' });
        await waitFor(() => {
            expect(editorCount()).toBe(1);
        });

        const editor = document.querySelector('[data-part="graphql-query-text"]');

        fireEvent.click(screen.getByRole('button', { name: 'Documentation' }));
        fireEvent.contextMenu(screen.getByRole('toolbar', { name: 'Editor actions' }));
        fireEvent.click(await screen.findByRole('menuitem', { name: 'Move left' }));

        expect(document.querySelector('[data-part="graphql-query-text"]')).toBe(editor);
        expect(editorCount()).toBe(1);
    });
});
