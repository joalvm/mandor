import { renderHook } from '@testing-library/react';
import { type ReactNode, useContext } from 'react';
import { describe, expect, it } from 'vitest';

import { DocsPageContext } from '../src/docs-page-context.js';
import { useDocsPage } from '../src/hooks/useDocsPage.js';

describe('the page of the documentation on screen (DocsPageContext)', () => {
    it('is no page at all outside DocsPage', () => {
        const { result } = renderHook(() => useContext(DocsPageContext));

        expect(result.current).toBeNull();
    });

    it('hands what is drawn in it the box that scrolls the page', () => {
        const scroller = document.createElement('div');

        function Page({ children }: { children: ReactNode }) {
            return <DocsPageContext value={{ scroller }}>{children}</DocsPageContext>;
        }

        const { result } = renderHook(() => useDocsPage(), { wrapper: Page });

        expect(result.current).toBe(scroller);
    });
});
