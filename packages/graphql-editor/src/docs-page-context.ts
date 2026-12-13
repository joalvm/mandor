import { createContext } from 'react';

/**
 * The page of the documentation on screen, given by `DocsPage`: the box that scrolls it, `null`
 * until it is laid out. No page at all is `null` in place of the whole value.
 */
export const DocsPageContext = createContext<{ scroller: HTMLElement | null } | null>(null);
