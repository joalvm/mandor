import type { GraphqlBlock } from '../graphql/graphql-block.js';

/**
 * One GraphQL operation of the collection of Realtime. It has no destination: the GraphQL
 * connection that is open sends it, which is what keeps the same operation good for every
 * connection of the workspace, the way a message is for a socket.
 */
export type OperationItem = {
    name: string;
    /** The query, its variables and the operation it runs, kept as written. */
    graphql: GraphqlBlock;
    /**
     * What this operation is for, in markdown. Absent until somebody writes it, because empty is
     * not a text.
     */
    description?: string | undefined;
};
