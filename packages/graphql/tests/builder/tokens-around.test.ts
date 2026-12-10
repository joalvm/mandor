import { Lexer, Source, TokenKind } from 'graphql';
import { describe, expect, it } from 'vitest';

import { tokenAfter, tokenBefore } from '../../src/builder/tokens-around.js';

describe('the tokens around a token', () => {
    it('skips the comments between two tokens', () => {
        const lexer = new Lexer(new Source('a # note\n# more\nb'));
        const first = lexer.advance();
        const second = lexer.advance();

        expect(tokenAfter(first)).toBe(second);
        expect(tokenBefore(second)).toBe(first);
    });

    it('gives the token itself at the edges of the document', () => {
        const lexer = new Lexer(new Source('a'));
        const start = lexer.token;

        lexer.advance();

        const end = lexer.advance();

        expect(start.kind).toBe(TokenKind.SOF);
        expect(end.kind).toBe(TokenKind.EOF);
        expect(tokenBefore(start)).toBe(start);
        expect(tokenAfter(end)).toBe(end);
    });
});
