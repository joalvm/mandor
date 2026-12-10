import { MessagesProvider } from '@mandor/i18n';
import type { GraphqlBlock } from '@mandor/schema';
import { SplitHalf, TooltipProvider, type EditorVariables } from '@mandor/ui';
import { render } from '@testing-library/react';
import { useState } from 'react';

import { SchemaDocs } from '../../src/components/docs/SchemaDocs.js';
import { SchemaDocsToggle } from '../../src/components/docs/SchemaDocsToggle.js';
import { GraphqlDocsHalf } from '../../src/components/editor/GraphqlDocsHalf.js';
import { GraphqlDocsSplit } from '../../src/components/editor/GraphqlDocsSplit.js';
import { GraphqlEditor } from '../../src/components/editor/GraphqlEditor.js';
import { GraphqlEditorEnd } from '../../src/components/editor/GraphqlEditorEnd.js';
import { GraphqlEditorHeader } from '../../src/components/editor/GraphqlEditorHeader.js';
import { GraphqlQueryEditors } from '../../src/components/editor/GraphqlQueryEditors.js';
import { GraphqlSchemaStatus } from '../../src/components/editor/GraphqlSchemaStatus.js';
import { GraphqlSyntaxNotice } from '../../src/components/editor/GraphqlSyntaxNotice.js';
import { OperationSelect } from '../../src/components/editor/OperationSelect.js';
import type { GraphqlSchemaFacts } from '../../src/lib/graphql-schema-view.js';

/** Nothing kept and nothing asked: a server that was never looked at. */
export const NO_FACTS: GraphqlSchemaFacts = { cache: null, error: null, loading: false };

const NO_VARIABLES: EditorVariables = { variablesOf: () => [] };

type DrawOptions = {
    facts?: GraphqlSchemaFacts;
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
    const { facts = NO_FACTS, onChange = () => undefined, refresh = () => undefined } = options;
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
            <GraphqlEditorHeader>
                <OperationSelect />
                <GraphqlEditorEnd>
                    <GraphqlSchemaStatus />
                    <SchemaDocsToggle />
                </GraphqlEditorEnd>
            </GraphqlEditorHeader>
            <GraphqlSyntaxNotice />
            <GraphqlDocsSplit>
                <GraphqlDocsHalf>
                    <SchemaDocs />
                </GraphqlDocsHalf>
                <SplitHalf>
                    <GraphqlQueryEditors variables={NO_VARIABLES} />
                </SplitHalf>
            </GraphqlDocsSplit>
        </GraphqlEditor>
    );
}
