import { operationsOf } from '@mandor/graphql';
import type { GraphqlBlock } from '@mandor/schema';
import { useMemo, type PropsWithChildren } from 'react';

import { GraphqlEditorContext } from '../../graphql-editor-context.js';
import { useDocsTrail } from '../../hooks/useDocsTrail.js';
import { graphqlSchemaViewOf, type GraphqlSchemaAsk } from '../../lib/graphql-schema-view.js';

type GraphqlEditorProps = PropsWithChildren<{
    block: GraphqlBlock;
    /** Names the editors of this block, so each keeps its own model and undo history. */
    modelKey: string;
    schema: GraphqlSchemaAsk;
    onChange: (block: GraphqlBlock) => void;
}>;

/**
 * A GraphQL operation being written: the query, its variables and the operation it runs, with
 * what is known of the schema it runs against. The parts written inside (the editors, the choice
 * of operation, the state of the schema) read the block from here and hand back the next one: the
 * query is parsed and the schema built once for all of them. The documentation beside it is the
 * editor's too: the header opens it, and the pages read in it outlive closing it.
 */
export function GraphqlEditor({ block, children, modelKey, schema, onChange }: GraphqlEditorProps) {
    const parsed = useMemo(() => operationsOf(block.query), [block.query]);
    const view = useMemo(() => graphqlSchemaViewOf(schema.facts), [schema.facts]);
    const docs = useDocsTrail();
    const editor = useMemo(
        () => ({
            block,
            docs,
            modelKey,
            parsed,
            refresh: schema.refresh,
            view,
            onChange,
        }),
        [block, docs, modelKey, parsed, schema.refresh, view, onChange],
    );

    return (
        <GraphqlEditorContext.Provider value={editor}>
            <div
                className="flex min-h-0 min-w-0 flex-1 flex-col gap-gap-control"
                data-part="graphql-editor"
            >
                {children}
            </div>
        </GraphqlEditorContext.Provider>
    );
}
