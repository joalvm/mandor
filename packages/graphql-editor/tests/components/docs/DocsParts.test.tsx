import { preloadMarkdownRuntime } from '@mandor/ui/testing/markdown-runtime';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { DocsHeading } from '../../../src/components/docs/DocsHeading.js';
import { DocsLink } from '../../../src/components/docs/DocsLink.js';
import { DocsSection } from '../../../src/components/docs/DocsSection.js';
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

    it('DocsSection lists its entries under its title and how many there are', () => {
        render(
            <DocsSection count={2} title="Fields">
                <li>hero</li>
                <li>villain</li>
            </DocsSection>,
        );

        expect(screen.getByRole('region', { name: 'Fields' })).toBeVisible();
        expect(screen.getByRole('heading', { name: /Fields/ })).toHaveTextContent('2');
        expect(screen.getAllByRole('listitem')).toHaveLength(2);
    });

    it('DocsSection draws nothing when it lists nothing', () => {
        render(
            <DocsSection count={0} title="Fields">
                <li>hero</li>
            </DocsSection>,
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
