import { graphqlDiagnostics, graphqlSuggestions, writtenVariables } from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';
import { useSplit } from '@mandor/shell';
import {
    CodeEditor,
    Collapsible,
    CollapsibleHeader,
    EditorRailFrame,
    SplitHalf,
    SplitPane,
    type EditorVariables,
} from '@mandor/ui';
import { useMemo, useState, type PropsWithChildren } from 'react';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import { followCaret } from '../../lib/follow-caret.js';
import { withGraphqlQuery } from '../../lib/with-graphql-query.js';
import { GraphqlRail } from './GraphqlRail.js';
import { GraphqlVariablesHalf } from './GraphqlVariablesHalf.js';

/** A query is longer than its variables. */
const GRAPHQL_SPLIT = 65;

/** What is written inside leads the buttons beside the query: the send, where there is one. */
type GraphqlQueryEditorsProps = PropsWithChildren<{
    /** What the editor of the variables reads of the `{{var}}` written in it. */
    variables: EditorVariables;
}>;

/**
 * The query over its variables, as Postman and GraphiQL lay them out: the variables fold into a
 * band under the query while nothing is written in them, and open where values were written. The
 * query has its buttons beside it, in the rail of every editor.
 */
export function GraphqlQueryEditors({ children, variables }: GraphqlQueryEditorsProps) {
    const labels = useMessages('graphql');
    const { block } = useGraphqlEditor();
    const [split, setSplit] = useSplit('graphql', GRAPHQL_SPLIT);
    /** How the variables start is read once, from what the block holds; then the person decides. */
    const [open, setOpen] = useState(() => block.variables.trim() !== '');

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col" data-part="graphql-query-editors">
            <SplitPane
                className="min-h-0 flex-1"
                collapsed={!open}
                direction="column"
                initial={GRAPHQL_SPLIT}
                label={labels('split')}
                onValueChange={setSplit}
                value={split}
            >
                <SplitHalf>
                    <EditorRailFrame>
                        <div className="h-full min-h-0 min-w-0" data-part="graphql-query-text">
                            <QueryEditor />
                        </div>
                        <GraphqlRail>{children}</GraphqlRail>
                    </EditorRailFrame>
                </SplitHalf>
                <GraphqlVariablesHalf onOpenChange={setOpen} open={open} variables={variables} />
            </SplitPane>
            <VariablesFolded onOpenChange={setOpen} open={open} />
        </div>
    );
}

/**
 * The query. With a schema it is checked against it and suggests from it; without one it is only
 * checked for syntax. The operation that runs is the one the caret last went into, as in GraphiQL.
 */
function QueryEditor() {
    const labels = useMessages('graphql');
    const { block, modelKey, view, onChange } = useGraphqlEditor();
    /** The editor compares these by identity: a new object each render would rebuild its providers. */
    const options = useMemo(
        () => ({
            check: graphqlDiagnostics(view.schema),
            wordWrap: 'on' as const,
            ...(view.schema === null ? {} : { suggest: graphqlSuggestions(view.schema) }),
        }),
        [view.schema],
    );

    return (
        <CodeEditor
            labels={{ editor: labels('query') }}
            language="graphql"
            modelKey={`${modelKey}-graphql-query`}
            onCaretMove={({ offset, value }) => {
                const next = followCaret(block, value, offset);

                if (next !== block) {
                    onChange(next);
                }
            }}
            onValueChange={(query) => {
                onChange(withGraphqlQuery(block, query));
            }}
            options={options}
            value={block.query}
        />
    );
}

type VariablesFoldedProps = { open: boolean; onOpenChange: (open: boolean) => void };

/**
 * The variables folded into their band under the query, one click from opening. Once something is
 * written in them the band says how many, so folding them does not hide that they are there.
 */
function VariablesFolded({ onOpenChange, open }: VariablesFoldedProps) {
    const labels = useMessages('graphql');
    const { block } = useGraphqlEditor();

    if (open) {
        return null;
    }

    const count = writtenVariables(block.variables);

    return (
        <div className="border-t border-border-subtle" data-part="graphql-variables-folded">
            <Collapsible onOpenChange={onOpenChange} open={false}>
                <CollapsibleHeader
                    title={count === 0 ? labels('variables') : labels('variablesCount', { count })}
                />
            </Collapsible>
        </div>
    );
}
