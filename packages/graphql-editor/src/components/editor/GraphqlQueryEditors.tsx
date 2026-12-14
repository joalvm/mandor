import {
    graphqlDiagnostics,
    graphqlSuggestions,
    prettyQuery,
    writtenVariables,
} from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';
import { useSplit } from '@mandor/shell';
import {
    CodeEditor,
    Collapsible,
    CollapsibleHeader,
    IconButton,
    SplitHalf,
    SplitPane,
    type EditorVariables,
} from '@mandor/ui';
import { useMemo, useState } from 'react';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import { followCaret } from '../../lib/follow-caret.js';
import { withGraphqlQuery } from '../../lib/with-graphql-query.js';
import { GraphqlVariablesHalf } from './GraphqlVariablesHalf.js';

/** A query is longer than its variables. */
const GRAPHQL_SPLIT = 65;

type GraphqlQueryEditorsProps = {
    /** What the editor of the variables reads of the `{{var}}` written in it. */
    variables: EditorVariables;
};

/**
 * The query over its variables, as Postman and GraphiQL lay them out: the variables fold into a
 * band under the query while nothing is written in them, and open where values were written.
 */
export function GraphqlQueryEditors({ variables }: GraphqlQueryEditorsProps) {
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
                <SplitHalf className="flex items-stretch">
                    <div className="min-h-0 min-w-0 flex-1" data-part="graphql-query-text">
                        <QueryEditor />
                    </div>
                    <QueryTools />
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

/**
 * The column beside the query, as GraphiQL's toolbar: its own width, so no line of the query runs
 * under a button. Its one tool lays the query out the way GraphiQL's prettify does; a query that
 * does not parse is left alone, since the editor already marks where it breaks.
 */
function QueryTools() {
    const labels = useMessages('graphql');
    const { block, onChange } = useGraphqlEditor();

    return (
        <div className="flex flex-col items-center p-gap-control" data-part="graphql-query-tools">
            <IconButton
                icon="format"
                label={labels('beautify')}
                onClick={() => {
                    const pretty = prettyQuery(block.query);

                    if (pretty !== null && pretty !== block.query) {
                        onChange(withGraphqlQuery(block, pretty));
                    }
                }}
            />
        </div>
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
