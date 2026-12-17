import { describe, expect, it } from 'vitest';

import { UnreadablePairs } from '../../src/pairs-json/unreadable-pairs.js';

describe('a text that does not read as pairs', () => {
    it('is an error that says whether more text could have finished it', () => {
        expect(new UnreadablePairs(true)).toBeInstanceOf(Error);
        expect(new UnreadablePairs(true).incomplete).toBe(true);
        expect(new UnreadablePairs(false).incomplete).toBe(false);
        expect(new UnreadablePairs(false).name).toBe('UnreadablePairs');
    });
});
