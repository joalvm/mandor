import type { RequestLine } from '@mandor/schema';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { shownPairsOf } from '../src/components/key-value-json/key-value-json-pairs.js';
import { useJsonDraftUnread } from '../src/hooks/useJsonDraftUnread.js';
import { keyValueDraftsStore } from '../src/key-value-drafts-store.js';

const RESOURCE = 'mandor://local/events/item/one';

const LINES: readonly RequestLine[] = [{ enabled: true, key: 'a', value: '1' }];

function keep(unread: boolean, lines: readonly RequestLine[] = LINES, table = 'params'): void {
    act(() => {
        keyValueDraftsStore.getState().keep(RESOURCE, table, {
            gone: [],
            nested: false,
            pairs: shownPairsOf(lines),
            text: '{"a": ',
            unread,
        });
    });
}

afterEach(() => {
    cleanup();
    keyValueDraftsStore.setState(keyValueDraftsStore.getInitialState(), true);
});

describe('the dot of a table whose JSON text cannot be read', () => {
    it('is off while the table has no text of its own', () => {
        const { result } = renderHook(() => useJsonDraftUnread(RESOURCE, 'params', LINES));

        expect(result.current).toBe(false);
    });

    it('is on while the text waiting is unread and the rows are the ones it was written over', () => {
        const { result } = renderHook(() => useJsonDraftUnread(RESOURCE, 'params', LINES));

        keep(true);

        expect(result.current).toBe(true);
    });

    it('is off for a text that reads', () => {
        const { result } = renderHook(() => useJsonDraftUnread(RESOURCE, 'params', LINES));

        keep(false);

        expect(result.current).toBe(false);
    });

    it('is off once the rows are not the ones the text was written over', () => {
        keep(true);

        const { result } = renderHook(() =>
            useJsonDraftUnread(RESOURCE, 'params', [{ enabled: true, key: 'z', value: '9' }]),
        );

        expect(result.current).toBe(false);
    });

    it('belongs to one table and leaves the others of the resource off', () => {
        keep(true, LINES, 'urlencoded');

        const { result } = renderHook(() => useJsonDraftUnread(RESOURCE, 'params', LINES));

        expect(result.current).toBe(false);
    });
});
