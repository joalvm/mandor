import { getLocation } from 'jsonc-parser';
import { describe, expect, it } from 'vitest';

import {
    filterOf,
    memberText,
    nextAfter,
    replacedAt,
    snippetText,
} from '../../src/schema-assist/schema-suggestion.js';
import { caret } from '../support/caret.js';

function replacedIn(written: string) {
    const { offset, text } = caret(written);

    return replacedAt(text, offset, getLocation(text, offset).previousNode);
}

describe('what a suggestion replaces', () => {
    it('takes a closed string whole and an open one up to the caret', () => {
        expect(replacedIn('{ "ab|c": 1 }')).toEqual({ from: 2, quoted: true, to: 7 });
        expect(replacedIn('{ "ab| }')).toEqual({ from: 2, quoted: true, to: 5 });
    });

    it('takes the bare word before the caret, or nothing', () => {
        expect(replacedIn('{ "a": tr| }')).toEqual({ from: 7, quoted: false, to: 9 });
        expect(replacedIn('{ "a": | }')).toEqual({ from: 7, quoted: false, to: 7 });
    });

    it('matches the typed letters behind the quote, and reads what follows past blanks', () => {
        expect(filterOf('type', { from: 0, quoted: true, to: 0 })).toBe('"type"');
        expect(filterOf('type', { from: 0, quoted: false, to: 0 })).toBe('type');
        expect(nextAfter('"a"   : 1', 3)).toBe(':');
        expect(nextAfter('"a"', 3)).toBe('');
    });
});

describe('what a suggestion writes', () => {
    it('writes a text into a snippet as it is', () => {
        expect(snippetText('a$b}c\\')).toBe('a\\$b\\}c\\\\');
    });

    /** The key is the writer's text: a keyword of the core starts with a `$`, which a snippet reads as a variable. */
    it('writes the key of a member as it is named, and the value as the snippet it is', () => {
        expect(memberText('$comment', '"$1"', '}')).toBe('"\\$comment": "$1"');
        expect(memberText('$comment', '"$1"', ',')).toBe('"\\$comment": "$1"');
        expect(memberText('$ref', '"$1"', ':')).toBe('"\\$ref"');
    });

    /**
     * A property is named by the writer, and its name can hold what a JSON string escapes: written
     * bare, a quote breaks the object and a backslash or a tab names another key.
     */
    it('writes the key as the JSON string of its name, kept as it is inside the snippet', () => {
        expect(memberText('a"b', '$1', '}')).toBe(String.raw`"a\\"b": $1`);
        expect(memberText('a\\b', '$1', '"')).toBe(String.raw`"a\\\\b": $1,`);
        expect(memberText('a\tb', '$1', ':')).toBe(String.raw`"a\\tb"`);
    });
});
