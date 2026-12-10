import { rootsOf, schemaTypesOf } from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';
import type { GraphQLSchema } from 'graphql';
import { useMemo } from 'react';

import { DocsSection } from './DocsSection.js';
import { DocsText } from './DocsText.js';
import { DocsTypeList } from './DocsTypeList.js';
import { DocsTyped } from './DocsTyped.js';

type DocsRootProps = { schema: GraphQLSchema };

/**
 * The first page of the documentation, as GraphiQL opens it: what the schema says of itself, the
 * root type of each kind of operation it has, and every other type.
 */
export function DocsRoot({ schema }: DocsRootProps) {
    const labels = useMessages('graphql');
    const roots = useMemo(() => rootsOf(schema), [schema]);
    const types = useMemo(() => schemaTypesOf(schema), [schema]);

    return (
        <div
            className="flex min-h-0 flex-1 flex-col gap-gap-section px-pad-panel pt-gap-control pb-pad-panel"
            data-part="docs-root"
        >
            <DocsText value={schema.description ?? labels('docsRootDescription')} />
            <DocsSection count={roots.length} title={labels('docsRootTypes')}>
                {roots.map((root) => (
                    <li key={root.operation}>
                        <DocsTyped typeLabel={root.typeName}>
                            <span className="text-text-info">{root.operation}</span>
                        </DocsTyped>
                    </li>
                ))}
            </DocsSection>
            <DocsTypeList types={types} />
        </div>
    );
}
