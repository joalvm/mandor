import { rootsOf, schemaTypesOf } from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';
import type { GraphQLSchema } from 'graphql';
import { useMemo } from 'react';

import { DocsEntryList } from './DocsEntryList.js';
import { DocsPage } from './DocsPage.js';
import { DocsText } from './DocsText.js';
import { DocsTypeList } from './DocsTypeList.js';
import { DocsTyped } from './DocsTyped.js';

type DocsRootProps = { schema: GraphQLSchema };

/**
 * The first page of the documentation, as GraphiQL opens it: what the schema says of itself, the
 * root type of each kind of operation it has, and every other type. In a panel too short for all
 * of it, the page scrolls and the list of types keeps room to be read.
 */
export function DocsRoot({ schema }: DocsRootProps) {
    const labels = useMessages('graphql');
    const roots = useMemo(() => rootsOf(schema), [schema]);
    const types = useMemo(() => schemaTypesOf(schema), [schema]);

    return (
        <DocsPage>
            <DocsText value={schema.description ?? labels('docsRootDescription')} />
            <DocsEntryList count={roots.length} title={labels('docsRootTypes')}>
                {roots.map((root) => (
                    <DocsTyped key={root.operation} typeLabel={root.typeName}>
                        <span className="text-text-info">{root.operation}</span>
                    </DocsTyped>
                ))}
            </DocsEntryList>
            <DocsTypeList types={types} />
        </DocsPage>
    );
}
