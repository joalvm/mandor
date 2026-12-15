import { type PropsWithChildren, useMemo, useState } from 'react';

import { DocsPageContext } from '../../docs-page-context.js';

/**
 * A page of the documentation: what scrolls under the trail, the first page, the page of a type
 * or the one of a field. The lists it holds draw the entries in view of it, once it is laid out:
 * the box is held as state, so they draw again when it arrives.
 */
export function DocsPage({ children }: PropsWithChildren) {
    const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
    const page = useMemo(() => ({ scroller }), [scroller]);

    return (
        <div
            className="flex min-h-0 flex-1 flex-col gap-gap-section overflow-y-auto px-pad-panel pt-gap-control pb-pad-panel"
            data-part="docs-page"
            ref={setScroller}
        >
            <DocsPageContext.Provider value={page}>{children}</DocsPageContext.Provider>
        </div>
    );
}
