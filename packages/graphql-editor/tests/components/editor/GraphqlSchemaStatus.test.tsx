import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GRAPHQL_CACHE } from '../../support/graphql-cache.js';
import { drawGraphqlEditor, NO_FACTS } from '../../support/draw-graphql-editor.js';

afterEach(cleanup);

const BLOCK = { query: '{ a }', variables: '' };

describe('the status of the schema', () => {
    it('offers to fetch it while there is none, and asks only when pressed', () => {
        const refresh = vi.fn();

        drawGraphqlEditor(BLOCK, { refresh });

        expect(screen.getByText('No schema')).toBeVisible();
        expect(refresh).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', { name: 'Fetch schema' }));

        expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('says when the schema came and offers to refresh it', () => {
        drawGraphqlEditor(BLOCK, { facts: { ...NO_FACTS, cache: GRAPHQL_CACHE } });

        expect(screen.getByText(/^Schema from /)).toBeVisible();
        expect(screen.getByRole('button', { name: 'Refresh' })).toBeVisible();
    });

    it('says the way the last ask failed, in words of the app', () => {
        drawGraphqlEditor(BLOCK, { facts: { ...NO_FACTS, error: 'graphql-introspection' } });

        expect(screen.getByText(/did not hand over its schema/)).toBeVisible();
        expect(screen.getByRole('button', { name: 'Fetch schema' })).toBeVisible();
    });

    it('says it is fetching and cannot be pressed again meanwhile', () => {
        drawGraphqlEditor(BLOCK, { facts: { ...NO_FACTS, loading: true } });

        expect(screen.getByText('Fetching schema…')).toBeVisible();
        expect(screen.getByRole('button', { name: 'Fetch schema' })).toBeDisabled();
    });
});
