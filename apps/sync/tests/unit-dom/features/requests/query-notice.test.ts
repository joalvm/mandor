import { beforeEach, describe, expect, it } from 'vitest';

import {
    queryNoticeStore,
    takesQueryNotice,
} from '../../../../src/renderer/features/requests/lib/query-notice.js';

beforeEach(() => {
    // The setup of the file starts the store clean; each case here starts a window of its own.
    queryNoticeStore.setState(queryNoticeStore.getInitialState(), true);
});

describe('the notice that QUERY is a new method', () => {
    it('is owed the first time QUERY is chosen over another method', () => {
        expect(takesQueryNotice('GET', 'QUERY')).toBe(true);
    });

    it('is owed once per window: the second choice stays quiet', () => {
        expect(takesQueryNotice('GET', 'QUERY')).toBe(true);
        expect(takesQueryNotice('POST', 'QUERY')).toBe(false);
    });

    it('is not owed when the request already is a QUERY', () => {
        expect(takesQueryNotice('QUERY', 'QUERY')).toBe(false);
        expect(queryNoticeStore.getState().announced).toBe(false);
    });

    it.each(['GET', 'POST', 'PURGE'])(
        'is not owed for %s, and it keeps the notice for QUERY',
        (method) => {
            expect(takesQueryNotice('PATCH', method)).toBe(false);
            expect(takesQueryNotice('PATCH', 'QUERY')).toBe(true);
        },
    );

    it('starts from a window that has told nothing', () => {
        expect(queryNoticeStore.getState().announced).toBe(false);
    });
});
