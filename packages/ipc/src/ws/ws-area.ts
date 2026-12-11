import type { Unsubscribe } from '../bridge/core-bridge.js';
import type { GraphqlSchemaCache } from '@mandor/schema';

import type { Empty, Result } from '../result/result.js';
import type { WsActivityPush } from './ws-activity.js';
import type { WsCloseRequest } from './ws-close.js';
import type { WsGraphqlSchemaRequest } from './ws-graphql-schema.js';
import type { WsOpenRequest } from './ws-open.js';
import type { WsOperationStartRequest } from './ws-operation-start.js';
import type { WsOperationStopRequest } from './ws-operation-stop.js';
import type { WsRetryNowRequest } from './ws-retry-now.js';
import type { WsScriptNote } from './ws-script-note.js';
import type { WsSendRequest } from './ws-send.js';
import type { WsStatePush } from './ws-state.js';

/**
 * The sockets of one window: open, send, close and retry, and what main pushes as each one
 * lives. Only Async serves it, so it sits beside its channels and not in the core.
 */
export type WsArea = {
    open: (input: WsOpenRequest) => Promise<Result<Empty>>;
    send: (input: WsSendRequest) => Promise<Result<Empty>>;
    close: (input: WsCloseRequest) => Promise<Result<Empty>>;
    retryNow: (input: WsRetryNowRequest) => Promise<Result<Empty>>;
    /** Starts a GraphQL operation on the open socket of a connection. */
    operationStart: (input: WsOperationStartRequest) => Promise<Result<Empty>>;
    /** Ends it: the server stops sending its frames. */
    operationStop: (input: WsOperationStopRequest) => Promise<Result<Empty>>;
    /** The schema kept for what the connection dials, or `null` when none was ever fetched. */
    readGraphqlSchema: (
        input: WsGraphqlSchemaRequest,
    ) => Promise<Result<GraphqlSchemaCache | null>>;
    /** Asks the open socket for its schema, keeps the answer and returns it. */
    introspectGraphqlSchema: (input: WsGraphqlSchemaRequest) => Promise<Result<GraphqlSchemaCache>>;
    onState: (handler: (push: WsStatePush) => void) => Unsubscribe;
    onActivity: (handler: (push: WsActivityPush) => void) => Unsubscribe;
    /** What the scripts of a connection said, as main pushes it. */
    onScriptNote: (handler: (note: WsScriptNote) => void) => Unsubscribe;
};
