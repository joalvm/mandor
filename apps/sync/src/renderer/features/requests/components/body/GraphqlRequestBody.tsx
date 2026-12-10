import {
    GraphqlDocsHalf,
    GraphqlDocsSplit,
    GraphqlEditor,
    GraphqlEditorEnd,
    GraphqlEditorHeader,
    GraphqlQueryEditors,
    GraphqlSchemaStatus,
    GraphqlSyntaxNotice,
    OperationSelect,
    SchemaDocs,
    SchemaDocsToggle,
    type GraphqlSchemaAsk,
} from '@mandor/graphql-editor';
import type { RequestBody, RequestBodyOf } from '@mandor/schema';
import { SplitHalf, type EditorVariables } from '@mandor/ui';

type GraphqlRequestBodyProps = {
    body: RequestBodyOf<'graphql'>;
    modelKey: string;
    schema: GraphqlSchemaAsk;
    /** What the editor of the variables reads of the `{{var}}` written in it. */
    variables: EditorVariables;
    onChange: (body: RequestBody) => void;
};

/**
 * A graphql body is the GraphQL block with its type: the editor writes the block, and the body
 * takes it back as a body of the same type.
 */
export function GraphqlRequestBody({
    body,
    modelKey,
    onChange,
    schema,
    variables,
}: GraphqlRequestBodyProps) {
    return (
        <GraphqlEditor
            block={body}
            modelKey={modelKey}
            onChange={(block) => {
                onChange({ ...block, type: 'graphql' });
            }}
            schema={schema}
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
                    <GraphqlQueryEditors variables={variables} />
                </SplitHalf>
            </GraphqlDocsSplit>
        </GraphqlEditor>
    );
}
