import {
    GraphqlDocsHalf,
    GraphqlDocsSplit,
    GraphqlEditor,
    GraphqlQueryEditors,
    SchemaDocs,
    SchemaDocsRail,
    type GraphqlSchemaAsk,
} from '@mandor/graphql-editor';
import type { GraphqlBlock } from '@mandor/schema';
import { SplitHalf, type EditorVariables } from '@mandor/ui';
import type { PropsWithChildren } from 'react';

type GraphqlOperationProps = PropsWithChildren<{
    block: GraphqlBlock;
    modelKey: string;
    schema: GraphqlSchemaAsk;
    /** What the editor of the variables reads of the `{{var}}` written in it. */
    variables: EditorVariables;
    onChange: (block: GraphqlBlock) => void;
}>;

/**
 * The operation as GraphiQL and Postman lay it out: the query over its variables, and the
 * documentation of the schema beside them, folded to the edge where there is a schema to write
 * against. What is written inside are the other ways to a schema this request has, shown where
 * the documentation waits for one. Whoever holds the block decides where it is written.
 */
export function GraphqlOperation({
    block,
    children,
    modelKey,
    onChange,
    schema,
    variables,
}: GraphqlOperationProps) {
    return (
        <GraphqlEditor block={block} modelKey={modelKey} onChange={onChange} schema={schema}>
            <SchemaDocsRail />
            <GraphqlDocsSplit>
                <GraphqlDocsHalf>
                    <SchemaDocs>{children}</SchemaDocs>
                </GraphqlDocsHalf>
                <SplitHalf>
                    <GraphqlQueryEditors variables={variables} />
                </SplitHalf>
            </GraphqlDocsSplit>
        </GraphqlEditor>
    );
}
