import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useDocsTrail } from '../../src/hooks/useDocsTrail.js';

describe('the way through the documentation of a schema', () => {
    it('starts closed, at the root', () => {
        const { result } = renderHook(useDocsTrail);

        expect(result.current).toMatchObject({ open: false, stack: [] });
    });

    it('opens on a type, then on a field, never on the same page twice in a row', () => {
        const { result } = renderHook(useDocsTrail);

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
        const { result } = renderHook(useDocsTrail);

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
        const { result } = renderHook(useDocsTrail);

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
        const { rerender, result } = renderHook(useDocsTrail);
        const first = result.current;

        rerender();

        expect(result.current).toBe(first);
    });
});
