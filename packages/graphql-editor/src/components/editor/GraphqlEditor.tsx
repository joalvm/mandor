import type { GraphqlBlock } from '@mandor/schema';
import { EditorRailFrame } from '@mandor/ui';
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
 * documentation and the rail of buttons that is last) read the block from here and hand back the
 * next one: the schema is built once for all of them. The documentation is the editor's too: the
 * pages read in it outlive folding it. It stands in the frame of a rail, so the rail is always
 * the height of everything it acts on.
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
                <EditorRailFrame>{children}</EditorRailFrame>
            </div>
        </GraphqlEditorContext.Provider>
    );
}
