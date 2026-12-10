import { graphqlDiagnostics, graphqlSuggestions } from '@mandor/graphql';
import { useEditorIssueMessage, useMessages } from '@mandor/i18n';
import { useSplit } from '@mandor/shell';
import { CodeEditor, SplitHalf, SplitPane, type EditorVariables } from '@mandor/ui';
import { useMemo } from 'react';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import { withGraphqlQuery } from '../../lib/with-graphql-query.js';

/** A query is longer than its variables. */
const GRAPHQL_SPLIT = 65;

type GraphqlQueryEditorsProps = {
    /** What the editor of the variables reads of the `{{var}}` written in it. */
    variables: EditorVariables;
};

/**
 * The query over its variables. With a schema the query is checked against it and suggests from
 * it; without one it is only checked for syntax.
 */
export function GraphqlQueryEditors({ variables }: GraphqlQueryEditorsProps) {
    const labels = useMessages('graphql');
    const issueMessage = useEditorIssueMessage();
    const { block, modelKey, view, onChange } = useGraphqlEditor();
    const [split, setSplit] = useSplit('graphql', GRAPHQL_SPLIT);
    /** The editor compares these by identity: a new object each render would rebuild its providers. */
    const queryOptions = useMemo(
        () => ({
            check: graphqlDiagnostics(view.schema),
            wordWrap: 'on' as const,
            ...(view.schema === null ? {} : { suggest: graphqlSuggestions(view.schema) }),
        }),
        [view.schema],
    );
    const variablesOptions = useMemo(
        () => ({ translate: issueMessage, variables, wordWrap: 'on' as const }),
        [issueMessage, variables],
    );

    return (
        <SplitPane
            className="h-full min-h-0 flex-1"
            direction="column"
            label={labels('split')}
            initial={GRAPHQL_SPLIT}
            onValueChange={setSplit}
            value={split}
        >
            <SplitHalf>
                <CodeEditor
                    labels={{ editor: labels('query') }}
                    language="graphql"
                    modelKey={`${modelKey}-graphql-query`}
                    onValueChange={(query) => {
                        onChange(withGraphqlQuery(block, query));
                    }}
                    options={queryOptions}
                    value={block.query}
                />
            </SplitHalf>
            <SplitHalf>
                <CodeEditor
                    labels={{ editor: labels('variables') }}
                    language="jsonc"
                    modelKey={`${modelKey}-graphql-variables`}
                    onValueChange={(next) => {
                        onChange({ ...block, variables: next });
                    }}
                    options={variablesOptions}
                    value={block.variables}
                />
            </SplitHalf>
        </SplitPane>
    );
}
