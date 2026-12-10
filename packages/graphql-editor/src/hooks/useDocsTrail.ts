import { useMemo, useState } from 'react';

import type { DocsPage } from '../lib/live-pages-of.js';

/** The documentation beside the editor: whether it is open, and the pages read on the way. */
export type DocsTrail = {
    open: boolean;
    /** The pages read, the last one on screen; empty, the root of the schema. */
    stack: readonly DocsPage[];
    /** Goes back to the page read at that depth of the way: 0 is the root. */
    jump: (depth: number) => void;
    /** Opens the page of a field, read after the ones already on the way. */
    showField: (type: string, field: string) => void;
    /** Opens the page of a type, read after the ones already on the way. */
    showType: (type: string) => void;
    /** Opens or closes the documentation, where it was left. */
    toggle: () => void;
};

type TrailState = { open: boolean; stack: readonly DocsPage[] };

const CLOSED: TrailState = { open: false, stack: [] };

/** The way with one more page at the end; the page already on screen is not read twice. */
function pushed(stack: readonly DocsPage[], page: DocsPage): readonly DocsPage[] {
    const top = stack.at(-1);

    return top?.type === page.type && top.field === page.field ? stack : [...stack, page];
}

/**
 * The documentation of one editor, closed until it is asked for. It is the editor's and dies with
 * it: the pages read belong to the query being written, not to the window.
 */
export function useDocsTrail(): DocsTrail {
    const [trail, setTrail] = useState<TrailState>(CLOSED);

    return useMemo(
        () => ({
            ...trail,
            jump: (depth: number) => {
                setTrail((now) => ({ ...now, stack: now.stack.slice(0, depth) }));
            },
            showField: (type: string, field: string) => {
                setTrail((now) => ({ open: true, stack: pushed(now.stack, { type, field }) }));
            },
            showType: (type: string) => {
                setTrail((now) => ({ open: true, stack: pushed(now.stack, { type }) }));
            },
            toggle: () => {
                setTrail((now) => ({ ...now, open: !now.open }));
            },
        }),
        [trail],
    );
}
