import { SchemaSourcePicker } from '@mandor/graphql-editor';
import type { Connection } from '@mandor/schema';

import { useConnectionGraphqlSchema } from '../../hooks/useConnectionGraphqlSchema.js';
import { useWorkspaceScope } from '../../hooks/useWorkspaceScope.js';

type GraphqlSchemaRowProps = {
    connection: Connection;
    onChoose: (schemaId: string | undefined) => void;
};

/**
 * Where the types of the server of a GraphQL connection come from: by default the server itself,
 * asked through the open socket, or a schema kept in the workspace for a server that does not
 * answer the introspection. The same picker the requests of the other app carry.
 */
export function GraphqlSchemaRow({ connection, onChoose }: GraphqlSchemaRowProps) {
    const ask = useConnectionGraphqlSchema(connection);
    const scope = useWorkspaceScope();

    if (scope === null) {
        return null;
    }

    return (
        <SchemaSourcePicker
            ask={ask}
            onChoose={onChoose}
            schemaId={connection.graphql?.schema}
            workspaceId={scope.workspaceId}
        />
    );
}
