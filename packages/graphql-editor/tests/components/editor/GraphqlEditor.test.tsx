import { cleanup, waitFor } from '@testing-library/react';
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
});
