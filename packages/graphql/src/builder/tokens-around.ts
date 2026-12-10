import { TokenKind, type Token } from 'graphql';

/** The token after this one, comments skipped; the last token of a document is its own next. */
export function tokenAfter(token: Token): Token {
    let next = token.next;

    while (next !== null && next.kind === TokenKind.COMMENT) {
        next = next.next;
    }

    return next ?? token;
}

/** The token before this one, comments skipped; the first token of a document is its own previous. */
export function tokenBefore(token: Token): Token {
    let previous = token.prev;

    while (previous !== null && previous.kind === TokenKind.COMMENT) {
        previous = previous.prev;
    }

    return previous ?? token;
}
