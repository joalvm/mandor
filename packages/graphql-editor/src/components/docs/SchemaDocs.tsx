import { typeDocsOf } from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';
import type { GraphQLSchema } from 'graphql';
import { useMemo } from 'react';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import { livePagesOf, type DocsPage } from '../../lib/live-pages-of.js';
import { GraphqlSchemaStatus } from '../editor/GraphqlSchemaStatus.js';
import { DocsRoot } from './DocsRoot.js';
import { DocsSearch } from './DocsSearch.js';
import { DocsTrailBar } from './DocsTrailBar.js';
import { FieldDocsView } from './FieldDocsView.js';
import { TypeDocsView } from './TypeDocsView.js';

/**
 * The documentation explorer of GraphiQL, beside the editors: the way back over the pages, the
 * search on the root and on a type, and the page on screen. Without a schema it says why, and
 * how to get one.
 *
 * The pages opened are kept by the editor and checked against the schema on screen: a schema
 * fetched anew that lost a type or a field takes the reader back to the last page that lives.
 */
export function SchemaDocs() {
    const labels = useMessages('graphql');
    const { view } = useGraphqlEditor();

    return (
        <section
            aria-label={labels('docs')}
            className="flex h-full min-h-0 min-w-0 flex-col"
            data-part="schema-docs"
        >
            <DocsWaiting shown={view.schema === null} />
            <DocsReader schema={view.schema} />
        </section>
    );
}

function DocsWaiting({ shown }: { shown: boolean }) {
    if (!shown) {
        return null;
    }

    return (
        <div
            className="flex min-h-0 flex-1 items-center justify-center p-pad-panel"
            data-part="schema-docs-waiting"
        >
            <GraphqlSchemaStatus />
        </div>
    );
}

function DocsReader({ schema }: { schema: GraphQLSchema | null }) {
    const { docs } = useGraphqlEditor();
    const pages = useMemo(
        () => (schema === null ? [] : livePagesOf(schema, docs.stack)),
        [docs.stack, schema],
    );
    const page = pages.at(-1);
    /** A page drawn anew on every step: its search and what it showed start over, as in GraphiQL. */
    const step = pages.map(({ field, type }) => `${type}.${field ?? ''}`).join('/');

    if (schema === null) {
        return null;
    }

    return (
        <>
            <DocsTrailBar pages={pages} />
            <DocsSearchOf key={`search:${step}`} page={page} schema={schema} />
            <DocsPageOf key={`page:${step}`} page={page} schema={schema} />
        </>
    );
}

type DocsPageOfProps = { page: DocsPage | undefined; schema: GraphQLSchema };

/** The search, on the root and on the page of a type; a field has nothing under it to search. */
function DocsSearchOf({ page, schema }: DocsPageOfProps) {
    if (page?.field !== undefined) {
        return null;
    }

    return <DocsSearch current={page?.type} schema={schema} />;
}

function DocsPageOf({ page, schema }: DocsPageOfProps) {
    const type = page === undefined ? undefined : typeDocsOf(schema, page.type);
    const field = type?.fields.find(({ name }) => name === page?.field);

    if (type === undefined) {
        return <DocsRoot schema={schema} />;
    }

    if (field === undefined) {
        return <TypeDocsView docs={type} />;
    }

    return <FieldDocsView field={field} />;
}
