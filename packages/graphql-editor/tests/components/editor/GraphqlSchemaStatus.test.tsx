import { byPart } from '@mandor/ui/testing';
import { cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GRAPHQL_CACHE } from '../../support/graphql-cache.js';
import { drawGraphqlEditor, NO_FACTS } from '../../support/draw-graphql-editor.js';

afterEach(cleanup);

const BLOCK = { query: '{ a }', variables: '' };

/** The status in the line above the editors; the documentation repeats it while there is no schema. */
function header() {
    return within(byPart('graphql-editor-header'));
}

describe('the status of the schema', () => {
    it('offers to fetch it while there is none, and asks only when pressed', () => {
        const refresh = vi.fn();

        drawGraphqlEditor(BLOCK, { refresh });

        expect(header().getByText('No schema')).toBeVisible();
        expect(refresh).not.toHaveBeenCalled();

        fireEvent.click(header().getByRole('button', { name: 'Fetch schema' }));

        expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('says when the schema came and offers to refresh it', () => {
        drawGraphqlEditor(BLOCK, { facts: { ...NO_FACTS, cache: GRAPHQL_CACHE } });

        expect(header().getByText(/^Schema from /)).toBeVisible();
        expect(header().getByRole('button', { name: 'Refresh' })).toBeVisible();
    });

    it('says the way the last ask failed, in words of the app', () => {
        drawGraphqlEditor(BLOCK, { facts: { ...NO_FACTS, error: 'graphql-introspection' } });

        expect(header().getByText(/did not hand over its schema/)).toBeVisible();
        expect(header().getByRole('button', { name: 'Fetch schema' })).toBeVisible();
    });

    it('says it is fetching and cannot be pressed again meanwhile', () => {
        drawGraphqlEditor(BLOCK, { facts: { ...NO_FACTS, loading: true } });

        expect(header().getByText('Fetching schema…')).toBeVisible();
        expect(header().getByRole('button', { name: 'Fetch schema' })).toBeDisabled();
    });
});
