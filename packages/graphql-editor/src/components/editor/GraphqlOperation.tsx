import type { GraphqlBlock } from '@mandor/schema';
import { SplitHalf, type EditorVariables } from '@mandor/ui';
import type { PropsWithChildren } from 'react';

import type { GraphqlSchemaAsk } from '../../lib/graphql-schema-view.js';
import { SchemaDocs } from '../docs/SchemaDocs.js';
import { SchemaDocsRail } from '../docs/SchemaDocsRail.js';
import { GraphqlDocsHalf } from './GraphqlDocsHalf.js';
import { GraphqlDocsSplit } from './GraphqlDocsSplit.js';
import { GraphqlEditor } from './GraphqlEditor.js';
import { GraphqlQueryEditors } from './GraphqlQueryEditors.js';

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
 * against. What is written inside are the other ways to a schema its owner has, shown where
 * the documentation waits for one. Whoever holds the block decides where it is written: a request
 * of Sync and an operation of Async compose it the same way.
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
