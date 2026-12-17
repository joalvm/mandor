import { describe, expect, it } from 'vitest';

import {
    blockPiece,
    descriptionBlocks,
    linePiece,
    startsLikeRow,
} from '../../src/pairs-json/pair-comments.js';

describe('a description as block comments', () => {
    it('is nothing when there is none, and one comment for each line otherwise', () => {
        expect(descriptionBlocks('')).toEqual([]);
        expect(descriptionBlocks('uno')).toEqual(['/* uno */']);
        expect(descriptionBlocks('uno\r\n\ndos\u2028')).toEqual([
            '/* uno */',
            '/*  */',
            '/* dos */',
            '/*  */',
        ]);
    });

    it('escapes what would close the comment and keeps the backslashes already there', () => {
        expect(descriptionBlocks('*/')).toEqual(['/* *\\/ */']);
        expect(descriptionBlocks('*\\/')).toEqual(['/* *\\\\/ */']);
        expect(descriptionBlocks('**/')).toEqual(['/* **\\/ */']);
        expect(descriptionBlocks('/* x')).toEqual(['/* /* x */']);
    });
});

describe('what a comment says', () => {
    it.each([
        ['/* a */', 'a'],
        ['/**/', ''],
        ['/* */', ''],
        ['/*  */', ''],
        ['/*  x  */', ' x '],
        ['/*x*/', 'x'],
        ['/* a *\\/ b */', 'a */ b'],
        ['/* *\\\\/ */', '*\\/'],
        ['/* a\r\nb\u2028c */', 'a\nb\nc'],
    ])('reads the block %j as %j', (comment, piece) => {
        expect(blockPiece(comment)).toBe(piece);
    });

    it('takes one space off the start of a line of a block of slashes', () => {
        expect(linePiece(' a')).toBe('a');
        expect(linePiece('  a')).toBe(' a');
        expect(linePiece('a')).toBe('a');
        expect(linePiece('')).toBe('');
    });
});

describe('where a commented line starts like a row', () => {
    it.each([
        ['"a": 1', 'object', true],
        ['  "a": 1', 'object', true],
        ['// note', 'object', true],
        ['1', 'object', false],
        ['{', 'object', false],
        ['', 'object', false],
        ['nota', 'object', false],
        ['"a"', 'list', true],
        ['1', 'list', true],
        ['-1', 'list', true],
        ['true', 'list', true],
        ['null', 'list', true],
        ['{"a": 1}', 'list', true],
        ['[1]', 'list', true],
        ['nota', 'list', false],
        [',', 'list', false],
        ['// note', 'list', false],
        ['"{{a}}"', 'list', true],
        ['{{a}}', 'list', true],
    ] as const)('says of %j in an %s that it is %s', (raw, context, starts) => {
        expect(startsLikeRow(raw, context)).toBe(starts);
    });
});
