import { shellStore } from '@mandor/shell';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { usePairsView } from '../src/hooks/usePairsView.js';

const RESOURCE = 'mandor://local/events/item/one';

afterEach(() => {
    cleanup();
    shellStore.getState().reset();
});

describe('the view of a table of pairs, rows or JSON', () => {
    it('is the one the caller asks for while the person chose none', () => {
        expect(renderHook(() => usePairsView(RESOURCE, 'params', 'rows')).result.current[0]).toBe(
            'rows',
        );
        expect(renderHook(() => usePairsView(RESOURCE, 'params', 'json')).result.current[0]).toBe(
            'json',
        );
    });

    it('opens the rows when the word a setting holds is no view', () => {
        expect(
            renderHook(() => usePairsView(RESOURCE, 'params', 'columns')).result.current[0],
        ).toBe('rows');
    });

    it('is the one chosen, kept with the resource and under the name of the table', () => {
        const { result } = renderHook(() => usePairsView(RESOURCE, 'params', 'rows'));

        act(() => {
            result.current[1]('json');
        });

        expect(result.current[0]).toBe('json');
        expect(shellStore.getState().sections[`${RESOURCE} params-view`]).toBe('json');
    });

    it('keeps one choice for each table of a resource', () => {
        const params = renderHook(() => usePairsView(RESOURCE, 'params', 'rows'));
        const fields = renderHook(() => usePairsView(RESOURCE, 'urlencoded', 'rows'));

        act(() => {
            params.result.current[1]('json');
        });

        expect(params.result.current[0]).toBe('json');
        expect(fields.result.current[0]).toBe('rows');
    });

    it('goes back to the fallback when what was kept is not a view', () => {
        shellStore.getState().setSection(`${RESOURCE} params-view`, 'old');

        expect(renderHook(() => usePairsView(RESOURCE, 'params', 'rows')).result.current[0]).toBe(
            'rows',
        );
    });
});
