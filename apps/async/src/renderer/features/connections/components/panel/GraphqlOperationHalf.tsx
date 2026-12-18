import { collectionStore } from '@mandor/collections';
import { useEditorVariables } from '@mandor/env';
import { GraphqlOperation, GraphqlRunName } from '@mandor/graphql-editor';
import { useMessages } from '@mandor/i18n';
import type { Connection, Environment, GraphqlBlock, Variable } from '@mandor/schema';
import { fireAndForget } from '@mandor/shell';
import { EditorRailRule, EditorRailSend } from '@mandor/ui';
import { useStore } from 'zustand';

import { itemPathOfResource } from '../../../../events/item-path-of-resource.js';
import { operationComposerStore } from '../../../../operation-composer/operation-composer-store.js';
import { sendOperation } from '../../../../operation-composer/send-operation.js';
import { useConnectionGraphqlSchema } from '../../hooks/useConnectionGraphqlSchema.js';
import { composerEventName } from '../../lib/composer-event-name.js';
import { composerTrail } from '../../lib/composer-trail.js';
import { ConnectionCrumbs } from './ConnectionCrumbs.js';

type GraphqlOperationHalfProps = {
    connection: Connection;
    /** The environment the connection resolves its variables against. */
    environment: Environment | undefined;
    onVariablesChange: (variables: readonly Variable[]) => void;
};

/** What a composer with nothing opened shows: an empty query, written into as free text. */
const NOTHING_OPEN: GraphqlBlock = { query: '', variables: '' };

/**
 * The half of the operation of a GraphQL connection: the editor of GraphiQL and Postman, with
 * what was typed or opened from the collection in it, and the send that takes it through this
 * connection, first in the buttons beside the query. It is always there, since a GraphQL connection is where an operation is written:
 * there is no empty state to look at and no operation to open first. The schema it reads is the
 * one the connection chose, and an operation of the collection that lands here is edited here.
 */
export function GraphqlOperationHalf({
    connection,
    environment,
    onVariablesChange,
}: GraphqlOperationHalfProps) {
    const messages = useMessages('connections');
    const composed = useStore(operationComposerStore, (state) => state.byConnection[connection.id]);
    const nodes = useStore(collectionStore, (state) => state.nodes);
    const schema = useConnectionGraphqlSchema(connection);
    const variables = useEditorVariables({ environment, onVariablesChange });
    const resource = composed?.resource ?? '';
    const block = composed?.graphql ?? NOTHING_OPEN;
    // The name is read back from the tree every time, so a rename lands here without the
    // composer being told: what it stored is where the operation is, not what it is called.
    const name = composerEventName(resource, composed?.name ?? '', nodes);
    const crumbs = resource === '' ? [messages('operation')] : composerTrail(resource, name, nodes);

    return (
        <div className="flex h-full min-h-0 min-w-0 flex-col" data-part="connection-operation">
            <ConnectionCrumbs
                closeLabel={messages('closeOperation')}
                onClose={() => {
                    operationComposerStore.getState().clear(connection.id);
                }}
                parts={crumbs}
                transport={connection.transport}
            >
                <GraphqlRunName
                    operationName={block.operationName}
                    owner={resource}
                    query={block.query}
                />
            </ConnectionCrumbs>
            <GraphqlOperation
                block={block}
                modelKey={`${connection.id}-${resource}`}
                onChange={(next) => {
                    operationComposerStore.getState().setGraphql(connection.id, next);
                }}
                schema={schema}
                variables={variables.editor}
            >
                <>
                    <EditorRailSend
                        label={messages('send')}
                        onClick={() => {
                            fireAndForget(
                                sendOperation(connection.id, {
                                    block,
                                    itemPath: itemPathOfResource(resource),
                                    name: name === '' ? null : name,
                                }),
                            );
                        }}
                    />
                    <EditorRailRule />
                </>
            </GraphqlOperation>
            {variables.popover}
        </div>
    );
}
