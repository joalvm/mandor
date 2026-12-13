import { useContext } from 'react';

import { DocsPageContext } from '../docs-page-context.js';

/** The box that scrolls the page a part of the documentation is drawn in; `null` until laid out. */
export function useDocsPage(): HTMLElement | null {
    const page = useContext(DocsPageContext);

    if (page === null) {
        throw new Error('A list of the documentation is drawn outside DocsPage');
    }

    return page.scroller;
}
