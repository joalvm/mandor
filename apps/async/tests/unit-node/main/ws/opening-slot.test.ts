import { describe, expect, it } from 'vitest';

import {
    beginOpening,
    cancelledOpen,
    endOpening,
    isLatestOpening,
} from '../../../../src/main/ws/opening-slot.js';

// The slot of the open in flight of a connection: one controller, the identity of that open.

describe('the open in flight of a connection', () => {
    it('stops the open it replaces, saying it was replaced, and takes its place', () => {
        const opening = new Map<string, AbortController>();
        const older = beginOpening(opening, 'echo');
        const newer = beginOpening(opening, 'echo');

        expect(older.signal.aborted).toBe(true);
        expect(older.signal.reason).toBe('replaced');
        expect(newer.signal.aborted).toBe(false);
        expect(opening.get('echo')).toBe(newer);
    });

    it('leaves the opens of other connections alone', () => {
        const opening = new Map<string, AbortController>();
        const other = beginOpening(opening, 'other');

        beginOpening(opening, 'echo');

        expect(other.signal.aborted).toBe(false);
        expect(opening.get('other')).toBe(other);
    });

    it('lets go of its own entry and keeps the one of a newer open', () => {
        const opening = new Map<string, AbortController>();
        const older = beginOpening(opening, 'echo');
        const newer = beginOpening(opening, 'echo');

        endOpening(opening, 'echo', older);

        expect(opening.get('echo')).toBe(newer);

        endOpening(opening, 'echo', newer);

        expect(opening.size).toBe(0);
    });

    it('is the latest while no open began after it, even once a close stopped it', () => {
        const opening = new Map<string, AbortController>();
        const stopped = beginOpening(opening, 'echo');

        stopped.abort('closed');

        expect(isLatestOpening(opening, 'echo', stopped)).toBe(true);

        const newer = beginOpening(opening, 'echo');

        expect(isLatestOpening(opening, 'echo', stopped)).toBe(false);
        expect(isLatestOpening(opening, 'echo', newer)).toBe(true);
    });

    it('is not the latest once its entry is gone', () => {
        const opening = new Map<string, AbortController>();
        const open = beginOpening(opening, 'echo');

        endOpening(opening, 'echo', open);

        expect(isLatestOpening(opening, 'echo', open)).toBe(false);
    });

    it('refuses an open that was stopped with the code of a cancel', () => {
        expect(cancelledOpen()).toMatchObject({ ok: false, error: { code: 'ws-open-cancelled' } });
    });
});
