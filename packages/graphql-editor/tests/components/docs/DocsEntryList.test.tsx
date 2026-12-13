import { preloadMarkdownRuntime } from '@mandor/ui/testing/markdown-runtime';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { answeredFacts, drawGraphqlEditor } from '../../support/draw-graphql-editor.js';
import { graphqlCacheOf } from '../../support/graphql-cache.js';

beforeAll(preloadMarkdownRuntime);

afterEach(cleanup);

/** A type of a large server: thousands of fields, each with a text in markdown. */
function largeSdl(count: number): string {
    const fields = Array.from(
        { length: count },
        (_, index) => `"""The field **${String(index)}**."""\n field${String(index)}: Int`,
    );

    return `type Query {\n${fields.join('\n')}\n}\nenum Size { ${['S', 'M', 'L'].join(' ')} }`;
}

function docs() {
    return within(screen.getByRole('region', { name: 'Documentation' }));
}

function openType(name: string, sdl: string): void {
    drawGraphqlEditor({ query: '', variables: '' }, { facts: answeredFacts(graphqlCacheOf(sdl)) });
    fireEvent.click(screen.getByRole('button', { name: 'Documentation' }));
    fireEvent.click(docs().getByRole('button', { name }));
}

/**
 * DocsEntryList draws, of the entries it is given, the ones in view of the DocsPage that scrolls
 * them (useDocsPage, useEntryWindow): a type of thousands of fields costs what one of a few does.
 */
describe('a list of the documentation of a large type', () => {
    it('says how many it holds and draws only the ones in view, from the first', () => {
        openType('Query', largeSdl(3000));

        const fields = within(docs().getByRole('region', { name: 'Fields' }));
        const drawn = fields.getAllByRole('listitem');

        expect(fields.getByText('3000')).toBeInTheDocument();
        expect(drawn.length).toBeGreaterThan(0);
        expect(drawn.length).toBeLessThan(100);
        expect(drawn[0]).toHaveTextContent('field0:IntThe field 0.');
        expect(drawn[1]).toHaveTextContent('field1:IntThe field 1.');
    });

    it('draws a short list whole', () => {
        drawGraphqlEditor(
            { query: '', variables: '' },
            { facts: answeredFacts(graphqlCacheOf(largeSdl(2))) },
        );
        fireEvent.click(screen.getByRole('button', { name: 'Documentation' }));
        fireEvent.click(
            within(docs().getByRole('region', { name: 'All schema types' })).getByText('Size'),
        );

        const values = within(docs().getByRole('region', { name: 'Values' }));

        expect(values.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
            'S',
            'M',
            'L',
        ]);
    });
});
