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
 * what is known of the schema it runs against. The parts written inside (the editors, the
 * documentation and its folded edge) read the block from here and hand back the next one: the
 * schema is built once for all of them. The documentation beside it is the editor's too: the
 * pages read in it outlive folding it.
 */
export function GraphqlEditor({ block, children, modelKey, schema, onChange }: GraphqlEditorProps) {
    const view = useMemo(() => graphqlSchemaViewOf(schema.facts), [schema.facts]);
    const docs = useDocsTrail(view);
    const editor = useMemo(
        () => ({
            block,
            docs,
            modelKey,
            refresh: schema.refresh,
            view,
            onChange,
        }),
        [block, docs, modelKey, schema.refresh, view, onChange],
    );

    return (
        <GraphqlEditorContext.Provider value={editor}>
            <div className="flex min-h-0 min-w-0 flex-1 items-stretch" data-part="graphql-editor">
                {children}
            </div>
        </GraphqlEditorContext.Provider>
    );
}
