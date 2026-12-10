import { describe, expect, it } from 'vitest';

import { stepHighlight } from '../../src/lib/step-highlight.js';

describe('walking a list with the arrows', () => {
    it('moves one line down and one line up', () => {
        expect(stepHighlight('ArrowDown', 0, 3)).toBe(1);
        expect(stepHighlight('ArrowUp', 2, 3)).toBe(1);
    });

    it('stops at either end of the list', () => {
        expect(stepHighlight('ArrowDown', 2, 3)).toBe(2);
        expect(stepHighlight('ArrowUp', 0, 3)).toBe(0);
    });

    it('leaves every other key, and an empty list, alone', () => {
        expect(stepHighlight('Enter', 0, 3)).toBeNull();
        expect(stepHighlight('ArrowDown', 0, 0)).toBeNull();
    });
});
