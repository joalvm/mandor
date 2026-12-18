import { matchedRequestLines, type RequestLine } from '@mandor/schema';
import { useResourceSection } from '@mandor/shell';
import { codeIndent } from '@mandor/ui';
import {
    jsonOfPairs,
    nestingOfPairs,
    pairsOfJson,
    readablePairs,
    type PairNesting,
} from '@mandor/validate';
import { useMemo } from 'react';
import { useStore } from 'zustand';

import { keyValueDraftsStore, type KeyValueDraft } from '../../key-value-drafts-store.js';
import { nestingOf } from './key-value-nestings.js';
import { sameJsonPairs, writtenPairsOf } from './key-value-json-pairs.js';

type UseKeyValueJsonInput = {
    lines: readonly RequestLine[];
    /** Hears the rows the text says; the owner writes them where they live, in the same call. */
    onLinesChange: (lines: readonly RequestLine[]) => void;
    resource: string;
    table: string;
};

/** What the JSON view of a table shows and the ways it changes. */
export type KeyValueJsonState = {
    /** Whether any row sits inside an object, which is when the style of nesting is offered. */
    nested: boolean;
    nesting: PairNesting;
    onNestingChange: (nesting: PairNesting) => void;
    onTextChange: (text: string) => void;
    text: string;
    /** Whether the text cannot be read, so the rows are those of the last one that could. */
    unread: boolean;
};

/**
 * The text of the JSON view of a table, and how it writes the rows. The rows are the truth: the
 * text is what they say, unless the person wrote a text of their own that still says them, in
 * which case it stays exactly as it was written. A text that cannot be read writes no row and
 * waits, kept with the resource, until it can.
 *
 * Nothing here is an effect: the text is read off the rows and the kept draft on every draw, so
 * there is no moment in which the two disagree for longer than the call that changes them.
 */
export function useKeyValueJson({
    lines,
    onLinesChange,
    resource,
    table,
}: UseKeyValueJsonInput): KeyValueJsonState {
    const kept = useStore(keyValueDraftsStore, (state) => state.drafts[resource]?.[table]);
    const [chosen, chooseNesting] = useResourceSection(resource, '', `${table}-nesting`);
    const written = useMemo(() => writtenPairsOf(lines), [lines]);
    const shown = useMemo(() => readablePairs(written), [written]);
    const nesting = nestingOf(chosen) ?? nestingOfPairs(written);
    const indent = codeIndent();
    // A text of the person's own counts only while it still says the rows the table holds.
    const current = kept !== undefined && sameJsonPairs(kept.pairs, shown) ? kept : undefined;
    const text = useMemo(
        () => current?.text ?? jsonOfPairs(written, { indent, nesting }),
        [current?.text, indent, nesting, written],
    );
    const readNested = useMemo(() => pairsOfJson(text, nesting)?.nested ?? false, [nesting, text]);
    const nested = current?.nested ?? readNested;

    function keep(draft: KeyValueDraft): void {
        keyValueDraftsStore.getState().keep(resource, table, draft);
    }

    function write(next: string, style: PairNesting): void {
        const reading = pairsOfJson(next, style);
        const gone = current?.gone ?? [];

        if (chosen !== style) {
            chooseNesting(style);
        }

        if (reading === null) {
            keep({ gone, nested, pairs: shown, text: next, unread: true });

            return;
        }

        const settled = { nested: reading.nested, pairs: reading.pairs, text: next, unread: false };

        if (sameJsonPairs(reading.pairs, shown)) {
            keep({ ...settled, gone });

            return;
        }

        const matched = matchedRequestLines(reading.pairs, lines, gone);

        // The text is kept before the rows are written, so no draw sees one without the other.
        keep({ ...settled, gone: matched.gone });
        onLinesChange(matched.lines);
    }

    return {
        nested,
        nesting,
        onNestingChange: (style) => {
            write(text, style);
        },
        onTextChange: (next) => {
            write(next, nesting);
        },
        text,
        unread: current?.unread ?? false,
    };
}
