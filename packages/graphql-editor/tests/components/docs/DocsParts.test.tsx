import { preloadMarkdownRuntime } from '@mandor/ui/testing/markdown-runtime';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { DocsHeading } from '../../../src/components/docs/DocsHeading.js';
import { DocsLink } from '../../../src/components/docs/DocsLink.js';
import { DocsEntryList } from '../../../src/components/docs/DocsEntryList.js';
import { DocsPage } from '../../../src/components/docs/DocsPage.js';
import { DocsText } from '../../../src/components/docs/DocsText.js';

beforeAll(preloadMarkdownRuntime);

afterEach(cleanup);

describe('the parts of a page of the documentation', () => {
    it('DocsHeading names a part of the page as a heading', () => {
        render(<DocsHeading>Fields</DocsHeading>);

        expect(screen.getByRole('heading', { level: 3, name: 'Fields' })).toBeVisible();
    });

    it('DocsLink opens the page of the name it carries', () => {
        const onOpen = vi.fn();

        render(
            <DocsLink onOpen={onOpen} tone="type">
                Hero
            </DocsLink>,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Hero' }));

        expect(onOpen).toHaveBeenCalledOnce();
    });

    it('DocsEntryList lists its entries under its title and how many there are', () => {
        render(
            <DocsPage>
                <DocsEntryList count={2} title="Fields">
                    <span key="hero">hero</span>
                    <span key="villain">villain</span>
                </DocsEntryList>
            </DocsPage>,
        );

        expect(screen.getByRole('region', { name: 'Fields' })).toBeVisible();
        expect(screen.getByRole('heading', { name: /Fields/ })).toHaveTextContent('2');
        expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
            'hero',
            'villain',
        ]);
    });

    it('DocsEntryList draws nothing when it lists nothing', () => {
        render(
            <DocsEntryList count={0} title="Fields">
                <span>hero</span>
            </DocsEntryList>,
        );

        expect(screen.queryByRole('region', { name: 'Fields' })).toBeNull();
    });

    it('DocsText reads what the schema says as markdown, and nothing when it is silent', async () => {
        const { rerender } = render(<DocsText value="The **hero** of the saga." />);

        expect(await screen.findByText('hero')).toBeVisible();

        rerender(<DocsText value="" />);

        expect(screen.queryByText('hero')).toBeNull();

        rerender(<DocsText value={undefined} />);

        expect(screen.queryByText('hero')).toBeNull();
    });
});
