import { failure, success, type Result } from '@mandor/ipc';
import type { GraphqlSchemaCache } from '@mandor/schema';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useIntrospectedSchema } from '../../src/hooks/useIntrospectedSchema.js';
import { graphqlCacheOf } from '../support/graphql-cache.js';

const KEPT = graphqlCacheOf('type Query { kept: Int }');
const ASKED = graphqlCacheOf('type Query { asked: Int }');

type Place = string | null;

/** The hook as an app wires it: what it reads and what it asks, each a spy. */
function wire(place: Place, asking = true) {
    const read = vi.fn<() => Promise<Result<GraphqlSchemaCache | null>>>(() =>
        Promise.resolve(success(KEPT)),
    );
    const introspect = vi.fn<() => Promise<Result<GraphqlSchemaCache>>>(() =>
        Promise.resolve(success(ASKED)),
    );
    const view = renderHook(
        (at: Place) => useIntrospectedSchema({ asking, introspect, place: at, read }),
        { initialProps: place },
    );

    return { introspect, read, ...view };
}

afterEach(() => {
    cleanup();
});

describe('the schema of the server a request or a connection points at', () => {
    it('is being read until the schema kept for the server answers', async () => {
        const { read, result } = wire('a');

        expect(result.current.facts).toMatchObject({ cache: null, loading: true });
        await waitFor(() => {
            expect(result.current.facts).toMatchObject({ cache: KEPT, loading: false });
        });
        expect(read).toHaveBeenCalledOnce();
    });

    it('reads again, and shows nothing of the old one, when the server changes', async () => {
        const { read, rerender, result } = wire('a');

        await waitFor(() => {
            expect(result.current.facts.loading).toBe(false);
        });
        rerender('b');

        expect(result.current.facts).toMatchObject({ cache: null, loading: true });
        await waitFor(() => {
            expect(result.current.facts.loading).toBe(false);
        });
        expect(read).toHaveBeenCalledTimes(2);
    });

    it('reads and asks nothing while it is off, or when there is no server yet', () => {
        const off = wire('a', false);
        const none = wire(null);

        act(() => {
            none.result.current.refresh();
        });

        expect(off.read).not.toHaveBeenCalled();
        expect(none.read).not.toHaveBeenCalled();
        expect(none.introspect).not.toHaveBeenCalled();
        expect(off.result.current.facts).toMatchObject({ cache: null, loading: false });
    });

    it('asks the server on request, says it is loading, and keeps what it answers', async () => {
        const { introspect, result } = wire('a');

        await waitFor(() => {
            expect(result.current.facts.loading).toBe(false);
        });
        act(() => {
            result.current.refresh();
        });

        expect(result.current.facts.loading).toBe(true);
        await waitFor(() => {
            expect(result.current.facts).toMatchObject({ cache: ASKED, loading: false });
        });
        expect(introspect).toHaveBeenCalledOnce();
    });

    it('keeps the schema it had when the ask fails, and says why by its code', async () => {
        const { introspect, result } = wire('a');

        introspect.mockResolvedValue(failure('ws-send-failed', 'no socket'));
        await waitFor(() => {
            expect(result.current.facts.cache).toBe(KEPT);
        });
        act(() => {
            result.current.refresh();
        });

        await waitFor(() => {
            expect(result.current.facts).toMatchObject({
                cache: KEPT,
                error: 'ws-send-failed',
                loading: false,
            });
        });
    });

    it('drops the answer of an ask that a later one replaced', async () => {
        const { introspect, result } = wire('a');
        const answers: ((value: Result<GraphqlSchemaCache>) => void)[] = [];

        introspect.mockImplementation(
            () =>
                new Promise((resolve) => {
                    answers.push(resolve);
                }),
        );
        await waitFor(() => {
            expect(result.current.facts.loading).toBe(false);
        });
        act(() => {
            result.current.refresh();
            result.current.refresh();
        });
        await act(async () => {
            answers[1]?.(success(ASKED));
            answers[0]?.(success(KEPT));
            await Promise.resolve();
        });

        expect(result.current.facts.cache).toBe(ASKED);
    });
});
