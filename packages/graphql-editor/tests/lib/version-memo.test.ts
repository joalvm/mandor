import { describe, expect, it, vi } from 'vitest';

import { versionMemo } from '../../src/lib/version-memo.js';

describe('what a window keeps of a few versions', () => {
    it('makes a version once and hands the same value to whoever reads it again', () => {
        const memo = versionMemo<object>(2);
        const make = vi.fn(() => ({}));

        expect(memo('v1', make)).toBe(memo('v1', make));
        expect(make).toHaveBeenCalledOnce();
    });

    it('keeps as many as it was told, letting go of the one read longest ago', () => {
        const memo = versionMemo<string>(2);
        const make = vi.fn((): string => 'made');

        memo('a', make);
        memo('b', make);
        memo('a', make);
        memo('c', make);
        make.mockClear();
        memo('a', make);
        memo('b', make);

        expect(make).toHaveBeenCalledOnce();
    });
});
