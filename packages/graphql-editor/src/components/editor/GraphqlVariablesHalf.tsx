import { useEditorIssueMessage, useMessages } from '@mandor/i18n';
import {
    CodeEditor,
    Collapsible,
    CollapsibleBody,
    CollapsibleHeader,
    SplitHalf,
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
    const labels = useMessages('graphql');
    const issueMessage = useEditorIssueMessage();
    const { block, modelKey, onChange } = useGraphqlEditor();
    /** The editor compares these by identity: a new object each render would rebuild its providers. */
    const options = useMemo(
        () => ({ translate: issueMessage, variables, wordWrap: 'on' as const }),
        [issueMessage, variables],
    );

    if (!open) {
        return null;
    }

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
