import { describe, expect, it } from 'vitest';

import type { UnreadableAt } from '../../src/pairs-json/unreadable-at.js';
import { unreadableOf } from '../../src/pairs-json/unreadable-of.js';
import { UnreadablePairs } from '../../src/pairs-json/unreadable-pairs.js';

describe('a text that does not read as pairs', () => {
    it('is an error that says whether more text could have finished it', () => {
        expect(new UnreadablePairs(true)).toBeInstanceOf(Error);
        expect(new UnreadablePairs(true).incomplete).toBe(true);
        expect(new UnreadablePairs(false).incomplete).toBe(false);
        expect(new UnreadablePairs(false).name).toBe('UnreadablePairs');
    });

    it('says where it stopped when a token stopped it', () => {
        const at: UnreadableAt = { from: 3, offRow: true, to: 9 };

        expect(new UnreadablePairs(false, at).at).toEqual(at);
        expect(new UnreadablePairs(false).at).toBeNull();
    });

    it('is what a reading that stopped is, and a text that does not read when a bug stopped it', () => {
        const own = new UnreadablePairs(true);

        expect(unreadableOf(own)).toBe(own);
        expect(unreadableOf(new TypeError('x'))).toBeInstanceOf(UnreadablePairs);
        expect(unreadableOf(new TypeError('x')).incomplete).toBe(false);
        expect(unreadableOf('x').at).toBeNull();
    });
});
