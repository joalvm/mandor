import { variablesSchemaOf } from '@mandor/graphql';
import { useEditorIssueMessage, useMessages } from '@mandor/i18n';
import {
    CodeEditor,
    Collapsible,
    CollapsibleBody,
    CollapsibleHeader,
    schemaLintOf,
    SplitHalf,
    useSettledValue,
    type EditorVariables,
} from '@mandor/ui';
import { useMemo } from 'react';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';

type GraphqlVariablesHalfProps = {
    open: boolean;
    /** What the editor of the variables reads of the `{{var}}` written in it. */
    variables: EditorVariables;
    onOpenChange: (open: boolean) => void;
};

/** The variables under the query, unfolded: the band that folds them over the editor of them. */
export function GraphqlVariablesHalf({ onOpenChange, open, variables }: GraphqlVariablesHalfProps) {
    if (!open) {
        return null;
    }

    return <VariablesBand onOpenChange={onOpenChange} variables={variables} />;
}

/**
 * The band with its editor, drawn only while it is open: what the operation that runs asks of the
 * variables is read for nobody while they are folded. The text is checked against it as it is
 * written; a variable that is missing, left over or of the wrong type is marked, and nothing else
 * changes: the request still goes out.
 */
function VariablesBand({
    onOpenChange,
    variables,
}: Pick<GraphqlVariablesHalfProps, 'onOpenChange' | 'variables'>) {
    const labels = useMessages('graphql');
    const issueMessage = useEditorIssueMessage();
    const { block, modelKey, onChange, view } = useGraphqlEditor();
    const { operationName, query } = block;
    // The query is read once it stops changing: a long one parsed at every key lagged the typing.
    const settledQuery = useSettledValue(query, modelKey);
    /** The text of the shape, not an object: it keeps its identity while the query is edited elsewhere. */
    const shape = useMemo(
        () => variablesSchemaOf(settledQuery, operationName, view.schema),
        [operationName, settledQuery, view.schema],
    );
    const schemaLint = useMemo(() => schemaLintOf(shape ?? undefined), [shape]);
    /** The editor compares these by identity: a new object each render would rebuild its providers. */
    const options = useMemo(
        () => ({ schemaLint, translate: issueMessage, variables, wordWrap: 'on' as const }),
        [issueMessage, schemaLint, variables],
    );

    return (
        <SplitHalf className="flex flex-col">
            <Collapsible onOpenChange={onOpenChange} open>
                <CollapsibleHeader title={labels('variables')} />
                <CollapsibleBody>
                    <CodeEditor
                        labels={{ editor: labels('variables') }}
                        language="jsonc"
                        modelKey={`${modelKey}-graphql-variables`}
                        onValueChange={(next) => {
                            onChange({ ...block, variables: next });
                        }}
                        options={options}
                        value={block.variables}
                    />
                </CollapsibleBody>
            </Collapsible>
        </SplitHalf>
    );
}
