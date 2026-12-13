import { type RowWindow, useRowWindow } from '@mandor/ui';
import type { RefObject } from 'react';

import { useDocsPage } from './useDocsPage.js';
import { useStartIn } from './useStartIn.js';

/**
 * What an entry stands before it is measured: a name and a line of what the schema says of it.
 * Each is measured once drawn, so a longer text costs nothing but a correction.
 */
const ENTRY_HEIGHT = 48;

/** The entries of a list that are in the DOM, where the first of them stands, and the whole. */
export type EntryWindow = Pick<RowWindow, 'drawn' | 'measure' | 'total'> & {
    /** How far down the list the first entry drawn stands. */
    offset: number;
};

/**
 * The entries of a list of the documentation that are on screen, in the page that scrolls them:
 * a type of thousands of fields draws the few in view, and its texts are read as they come.
 */
export function useEntryWindow(
    keys: readonly string[],
    /** The box of the whole list, as tall as all of it: where it starts is measured from it. */
    viewport: RefObject<HTMLElement | null>,
): EntryWindow {
    const page = useDocsPage();
    const start = useStartIn(page, viewport);
    const view = useRowWindow({
        count: keys.length,
        keyOf: (index) => keys[index] ?? index,
        rowHeight: ENTRY_HEIGHT,
        scroller: () => page,
        scrollMargin: start,
    });

    return {
        drawn: view.drawn,
        measure: view.measure,
        offset: (view.drawn[0]?.start ?? start) - start,
        total: view.total,
    };
}
