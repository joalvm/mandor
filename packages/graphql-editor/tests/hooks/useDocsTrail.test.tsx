import { act, renderHook } from '@testing-library/react';
import { buildSchema } from 'graphql';
import { describe, expect, it } from 'vitest';

import { useDocsTrail } from '../../src/hooks/useDocsTrail.js';
import type { GraphqlSchemaView } from '../../src/lib/graphql-schema-view.js';

type Seen = Pick<GraphqlSchemaView, 'schema' | 'state'>;

const READY: Seen = { schema: buildSchema('type Query { a: Int }'), state: 'ready' };
const NONE: Seen = { schema: null, state: 'none' };
const READING: Seen = { schema: null, state: 'loading' };

/** A trail over a schema already there: it starts folded, so each test opens it by walking. */
function readyTrail() {
    return renderHook(() => useDocsTrail(READY));
}

/** Postman's explorer starts the same way: open on the ways to a schema, folded over one. */
describe('how the documentation of a schema starts', () => {
    it('starts folded, at the root, where there is a schema to write against', () => {
        const { result } = readyTrail();

        expect(result.current).toMatchObject({ open: false, stack: [] });
    });

    it('starts open where there is no schema yet', () => {
        const { result } = renderHook(() => useDocsTrail(NONE));

        expect(result.current.open).toBe(true);
    });

    it('waits for the schema kept to be read before it decides', () => {
        const { rerender, result } = renderHook((seen: Seen) => useDocsTrail(seen), {
            initialProps: READING,
        });

        expect(result.current.open).toBe(false);

        rerender(READY);

        expect(result.current.open).toBe(false);
    });

    it('decides once: a schema that comes later leaves it as the person has it', () => {
        const { rerender, result } = renderHook((seen: Seen) => useDocsTrail(seen), {
            initialProps: NONE,
        });

        rerender(READY);

        expect(result.current.open).toBe(true);
    });

    it('opens when the person asks, before anything was decided', () => {
        const { result } = renderHook(() => useDocsTrail(READING));

        act(() => {
            result.current.toggle();
        });

        expect(result.current.open).toBe(true);
    });
});

describe('the way through the documentation of a schema', () => {
    it('opens on a type, then on a field, never on the same page twice in a row', () => {
        const { result } = readyTrail();

        act(() => {
            result.current.showType('Query');
        });
        act(() => {
            result.current.showType('Query');
        });
        act(() => {
            result.current.showField('Query', 'hero');
        });
        act(() => {
            result.current.showField('Query', 'hero');
        });

        expect(result.current).toMatchObject({
            open: true,
            stack: [{ type: 'Query' }, { type: 'Query', field: 'hero' }],
        });
    });

    it('goes back to any page of the way, down to the root', () => {
        const { result } = readyTrail();

        act(() => {
            result.current.showType('Query');
        });
        act(() => {
            result.current.showType('Character');
        });
        act(() => {
            result.current.jump(1);
        });

        expect(result.current.stack).toEqual([{ type: 'Query' }]);

        act(() => {
            result.current.jump(0);
        });

        expect(result.current).toMatchObject({ open: true, stack: [] });
    });

    it('closes and opens again on the page it was on', () => {
        const { result } = readyTrail();

        act(() => {
            result.current.showType('Episode');
        });
        act(() => {
            result.current.toggle();
        });

        expect(result.current).toMatchObject({ open: false, stack: [{ type: 'Episode' }] });

        act(() => {
            result.current.toggle();
        });

        expect(result.current).toMatchObject({ open: true, stack: [{ type: 'Episode' }] });
    });

    it('is the same object while nothing changes', () => {
        const { rerender, result } = readyTrail();
        const first = result.current;

        rerender();

        expect(result.current).toBe(first);
    });
});
