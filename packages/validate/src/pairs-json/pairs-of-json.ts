import type { PairNesting, PairsReading } from './json-pair.js';
import { isShownPair } from './pair-entry.js';
import { readBody } from './pair-body.js';
import { significantToken } from './pair-comment-block.js';
import { PAIR_KIND } from './pair-kinds.js';
import {
    consumeToken,
    failAt,
    readingOf,
    settledPending,
    type PairFrame,
    type PairReading,
} from './pair-reading.js';
import { scanPairs } from './pair-tokens.js';
import type { UnreadableAt } from './unreadable-at.js';
import { unreadableOf } from './unreadable-of.js';
import { UnreadablePairs } from './unreadable-pairs.js';

/** The rows a text of the JSON view says, or `null` when it cannot be read whole. */
export function pairsOfJson(text: string, nesting: PairNesting): PairsReading | null {
    const read = readPairs(text, nesting);

    return read instanceof UnreadablePairs ? null : read;
}

/**
 * Where a text stops reading, or `null` when it reads: the span of the token it could not take,
 * the whole text when the scanner broke before any token. What a caller marks, and says why.
 */
export function unreadPairs(text: string, nesting: PairNesting): UnreadableAt | null {
    const read = readPairs(text, nesting);

    if (!(read instanceof UnreadablePairs)) {
        return null;
    }

    return read.at ?? { from: 0, offRow: false, to: text.length };
}

function readPairs(text: string, nesting: PairNesting): PairsReading | UnreadablePairs {
    const scan = scanPairs(text);

    if (scan.fault !== null) {
        return new UnreadablePairs(scan.fault === 'incomplete');
    }

    const reading = readingOf(scan, nesting, false);

    try {
        readDocument(reading);
    } catch (error) {
        return unreadableOf(error);
    }

    settledPending(reading);

    return { nested: reading.nested, pairs: reading.rows.filter(isShownPair) };
}

/** One object, or nothing; the comments around it are the text of the rows. */
function readDocument(reading: PairReading): void {
    const around: PairFrame = { context: 'document', index: 0, path: [] };
    const first = significantToken(reading, around, readBody);

    if (first.kind !== PAIR_KIND.eof) {
        if (first.kind !== PAIR_KIND.openBrace) {
            failAt(first);
        }

        consumeToken(reading);
        readBody(reading, { context: 'object', index: 0, path: [] }, PAIR_KIND.closeBrace);
    }

    const last = significantToken(reading, around, readBody);

    if (last.kind !== PAIR_KIND.eof) {
        failAt(last);
    }
}
