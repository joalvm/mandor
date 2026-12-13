import type { ErrorCode } from '@mandor/ipc';

import { openOperationInComposer } from '../../../operation-composer/open-operation-in-composer.js';
import { outboundPort } from '../../../outbound/outbound-registry.js';

import { flushPendingOperationWrite } from './pending-operation-write.js';

/**
 * Makes a GraphQL connection and lays the operation in its composer. A connection just made has
 * no url, so the operation is not sent: it waits in the composer of the tab that opened, where
 * the address is written and the send is one press away. The file is written first, because the
 * composer reads the operation from it.
 */
export async function deliverToNewConnection(
    resource: string,
    connectionName: string,
    notify: (code: ErrorCode) => void,
): Promise<void> {
    const target = await outboundPort()?.createTarget('graphql', connectionName, notify);

    if (target === null || target === undefined) {
        return;
    }

    await flushPendingOperationWrite(resource);
    openOperationInComposer(resource);
}
