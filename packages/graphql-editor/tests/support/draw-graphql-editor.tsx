import { MessagesProvider } from '@mandor/i18n';
import type { GraphqlBlock } from '@mandor/schema';
import { TooltipProvider, type EditorVariables } from '@mandor/ui';
import { render } from '@testing-library/react';

import { GraphqlEditor } from '../../src/components/editor/GraphqlEditor.js';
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
    const { facts = NO_FACTS, onChange = () => undefined, refresh = () => undefined } = options;

    render(
        <MessagesProvider preferences={{ language: 'en' }}>
            <TooltipProvider>
                <GraphqlEditor
                    block={block}
                    modelKey="r1"
                    onChange={onChange}
                    schema={{ facts, refresh }}
                >
                    <GraphqlEditorHeader>
                        <OperationSelect />
                        <GraphqlSchemaStatus />
                    </GraphqlEditorHeader>
                    <GraphqlSyntaxNotice />
                    <GraphqlQueryEditors variables={NO_VARIABLES} />
                </GraphqlEditor>
            </TooltipProvider>
        </MessagesProvider>,
    );
}
