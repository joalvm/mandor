import { shellStore } from '@mandor/shell';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { useParamsView } from '../../../../../src/renderer/features/requests/hooks/useParamsView.js';
import { AppProviders } from '../../../support/app-providers.js';

const RESOURCE = 'mandor://local/events/item/one';

function prefer(view: string): void {
    window.localStorage.setItem(
        'mandor.preferences',
        JSON.stringify({ 'editor.paramsView': view }),
    );
}

beforeEach(() => {
    window.localStorage.clear();
});

afterEach(() => {
    cleanup();
    shellStore.getState().reset();
    window.localStorage.clear();
});

describe('the view a table of pairs of a request opens in', () => {
    it('is the table, until the setting says otherwise', () => {
        const { result } = renderHook(() => useParamsView(RESOURCE, 'params'), {
            wrapper: AppProviders,
        });

        expect(result.current[0]).toBe('rows');
    });

    it('is the one the setting names, for a table that was never switched', () => {
        prefer('json');

        const { result } = renderHook(() => useParamsView(RESOURCE, 'params'), {
            wrapper: AppProviders,
        });

        expect(result.current[0]).toBe('json');
    });

    it('is the table when the setting holds a word that is no view', () => {
        prefer('columns');

        const { result } = renderHook(() => useParamsView(RESOURCE, 'params'), {
            wrapper: AppProviders,
        });

        expect(result.current[0]).toBe('rows');
    });

    it('is the one chosen, for that table only and for as long as the resource stays open', () => {
        const params = renderHook(() => useParamsView(RESOURCE, 'params'), {
            wrapper: AppProviders,
        });
        const fields = renderHook(() => useParamsView(RESOURCE, 'urlencoded'), {
            wrapper: AppProviders,
        });

        act(() => {
            params.result.current[1]('json');
        });

        expect(params.result.current[0]).toBe('json');
        expect(fields.result.current[0]).toBe('rows');
    });
});
