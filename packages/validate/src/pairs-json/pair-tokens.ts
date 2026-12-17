import { createScanner } from 'jsonc-parser';

import { maskedTemplates } from '../template-mask/template-mask.js';
import { PAIR_KIND, SPACING_KINDS } from './pair-kinds.js';

/** A token of the text: what it is, where, on which line, and whether nothing stands before it on its line. */
export type PairToken = {
    end: number;
    kind: number;
    line: number;
    offset: number;
    own: boolean;
    text: string;
};

/** Why the scanner stopped: a comment left open, which more text could close, or something no text mends. */
export type PairFault = 'incomplete' | 'invalid';

/** The tokens of a text, with the end of it apart; `fault` says why the scanner stopped, if it did. */
export type PairScan = {
    end: PairToken;
    fault: PairFault | null;
    tokens: PairToken[];
};

const BREAKS = /\r\n|\r|\n/gu;

/** The scanner's own code for a block comment that never closes. */
const UNTERMINATED_COMMENT = 1;

function breaksIn(text: string): number {
    return [...text.matchAll(BREAKS)].length;
}

/** Where the scan stands: the line it is on, and the last line a token ended on. */
type Position = { last: number; line: number };

/**
 * The tokens of a text as the editor reads it, templates masked: the same scanner, so the same
 * answer. Each token keeps its text from the written text, not the masked one. A text the scanner
 * cannot read says so: unfinished when a comment left open could still be closed by more text.
 */
export function scanPairs(text: string): PairScan {
    const masked = maskedTemplates(text);
    const scanner = createScanner(masked, false);
    const tokens: PairToken[] = [];
    const at: Position = { last: -1, line: 0 };
    let kind: number = scanner.scan();

    while (kind !== PAIR_KIND.eof) {
        const offset = scanner.getTokenOffset();
        const end = offset + scanner.getTokenLength();
        const error: number = scanner.getTokenError();

        if (error !== 0) {
            const fault = error === UNTERMINATED_COMMENT ? 'incomplete' : 'invalid';

            return { end: endOf(text, at), fault, tokens };
        }

        at.line += kind === PAIR_KIND.lineBreak ? 1 : 0;

        if (!SPACING_KINDS.has(kind)) {
            tokens.push({
                end,
                kind,
                line: at.line,
                offset,
                own: at.line !== at.last,
                text: text.slice(offset, end),
            });
            at.line += breaksIn(masked.slice(offset, end));
            at.last = at.line;
        }

        kind = scanner.scan();
    }

    return { end: endOf(text, at), fault: null, tokens };
}

function endOf(text: string, at: Position): PairToken {
    return {
        end: text.length,
        kind: PAIR_KIND.eof,
        line: at.line,
        offset: text.length,
        own: at.line !== at.last,
        text: '',
    };
}
