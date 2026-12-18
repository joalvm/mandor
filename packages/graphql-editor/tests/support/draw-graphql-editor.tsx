import { MessagesProvider } from '@mandor/i18n';
import type { GraphqlBlock, GraphqlSchemaCache } from '@mandor/schema';
import { SplitHalf, TooltipProvider, type EditorVariables } from '@mandor/ui';
import { render } from '@testing-library/react';
import { useState, type ReactNode } from 'react';

import { SchemaDocs } from '../../src/components/docs/SchemaDocs.js';
import { SchemaDocsRail } from '../../src/components/docs/SchemaDocsRail.js';
import { GraphqlDocsHalf } from '../../src/components/editor/GraphqlDocsHalf.js';
import { GraphqlDocsSplit } from '../../src/components/editor/GraphqlDocsSplit.js';
import { GraphqlEditor } from '../../src/components/editor/GraphqlEditor.js';
import { GraphqlQueryEditors } from '../../src/components/editor/GraphqlQueryEditors.js';
import type { GraphqlSchemaFacts } from '../../src/lib/graphql-schema-view.js';

/** Nothing kept and nothing asked: a server that was never looked at. */
export const NO_FACTS = {
    cache: null,
    error: null,
    loading: false,
    source: 'introspection',
    version: 'none',
} satisfies GraphqlSchemaFacts;

/** How many answers the tests made up: each is a version no other test reads. */
let answers = 0;

/** What a server that answered with `cache` comes to, at a version of its own. */
export function answeredFacts(cache: GraphqlSchemaCache): GraphqlSchemaFacts {
    answers += 1;

    return { ...NO_FACTS, cache, version: `answered-${String(answers)}` };
}

const NO_VARIABLES: EditorVariables = { variablesOf: () => [] };

type DrawOptions = {
    facts?: GraphqlSchemaFacts;
    /** What goes first in the buttons beside the query. */
    lead?: ReactNode;
    onChange?: (block: GraphqlBlock) => void;
    refresh?: () => void;
};

/** The editor with every part, written the way an app writes it. */
export function drawGraphqlEditor(block: GraphqlBlock, options: DrawOptions = {}): void {
    render(
        <MessagesProvider preferences={{ language: 'en' }}>
            <TooltipProvider>
                <LiveEditor block={block} options={options} />
            </TooltipProvider>
        </MessagesProvider>,
    );
}

/** Keeps what the editor writes, as the request around it does, and tells the test each change. */
function LiveEditor({ block, options }: { block: GraphqlBlock; options: DrawOptions }) {
    const {
        facts = NO_FACTS,
        lead,
        onChange = () => undefined,
        refresh = () => undefined,
    } = options;
    const [shown, setShown] = useState(block);

    return (
        <GraphqlEditor
            block={shown}
            modelKey="r1"
            onChange={(next) => {
                setShown(next);
                onChange(next);
            }}
            schema={{ facts, refresh }}
        >
            <SchemaDocsRail />
            <GraphqlDocsSplit>
                <GraphqlDocsHalf>
                    <SchemaDocs />
                </GraphqlDocsHalf>
                <SplitHalf>
                    <GraphqlQueryEditors variables={NO_VARIABLES}>{lead}</GraphqlQueryEditors>
                </SplitHalf>
            </GraphqlDocsSplit>
        </GraphqlEditor>
    );
}
