import { describe, expect, it } from 'vitest';

import {
    HORIZONTAL,
    IGNORED,
    indentAt,
    isMadeOf,
    lineEndOf,
    lineStartOf,
    nextLineStartOf,
    SEPARATORS,
    skipBack,
    skipForward,
} from '../../src/builder/text-lines.js';

const TEXT = 'a {\r\n  b, c\n\td\n';

describe('lines of a text', () => {
    it('finds where the line of an offset starts', () => {
        expect(lineStartOf(TEXT, 0)).toBe(0);
        expect(lineStartOf(TEXT, TEXT.indexOf('c'))).toBe(TEXT.indexOf('  b'));
    });

    it('finds where the next line starts, or the end of a text without one', () => {
        expect(nextLineStartOf(TEXT, 0)).toBe(TEXT.indexOf('  b'));
        expect(nextLineStartOf('last', 1)).toBe('last'.length);
    });

    it('finds where a line ends, before its \\r\\n or \\n', () => {
        expect(lineEndOf(TEXT, 0)).toBe(TEXT.indexOf('\r'));
        expect(lineEndOf(TEXT, TEXT.indexOf('b'))).toBe(TEXT.indexOf('c') + 1);
        expect(lineEndOf('last', 1)).toBe('last'.length);
    });

    it('gives the blanks that open the line of an offset', () => {
        expect(indentAt(TEXT, TEXT.indexOf('c'))).toBe('  ');
        expect(indentAt(TEXT, TEXT.indexOf('d'))).toBe('\t');
        expect(indentAt(TEXT, 1)).toBe('');
    });
});

describe('runs of characters', () => {
    it('skips forward and back over the characters given', () => {
        expect(skipForward('a ,\n b', 1, SEPARATORS)).toBe(3);
        expect(skipForward('a ,\n b', 1, IGNORED)).toBe(5);
        expect(skipBack('a ,\n b', 5, HORIZONTAL)).toBe(4);
        expect(skipBack('a ,\n b', 5, IGNORED)).toBe(1);
    });

    it('tells whether a stretch holds only the characters given', () => {
        expect(isMadeOf('a , b', 1, 4, SEPARATORS)).toBe(true);
        expect(isMadeOf('a , b', 1, 5, SEPARATORS)).toBe(false);
        expect(isMadeOf('ab', 1, 1, SEPARATORS)).toBe(true);
    });
});
