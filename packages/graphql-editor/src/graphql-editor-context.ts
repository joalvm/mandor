import type { operationsOf } from '@mandor/graphql';
import type { GraphqlBlock } from '@mandor/schema';
import { createContext } from 'react';

import type { DocsTrail } from './hooks/useDocsTrail.js';
import type { GraphqlSchemaView } from './lib/graphql-schema-view.js';

/** What `GraphqlEditor` gives the parts written inside it. */
export type GraphqlEditorValue = {
    block: GraphqlBlock;
    /** The documentation beside the editor: the pages opened, and whether it is open. */
    docs: DocsTrail;
    /** Names the editors of this block, so each keeps its own model and undo history. */
    modelKey: string;
    /** The operations of the query, read once per change of it for every part. */
    parsed: ReturnType<typeof operationsOf>;
    /** Asks for the schema again, the way the app asks for it. */
    refresh: () => void;
    view: GraphqlSchemaView;
    onChange: (block: GraphqlBlock) => void;
};

/** The editor whose parts are being drawn, given by `GraphqlEditor`. */
export const GraphqlEditorContext = createContext<GraphqlEditorValue | null>(null);
