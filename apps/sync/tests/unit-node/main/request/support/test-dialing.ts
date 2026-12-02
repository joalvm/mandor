import { memoryTokenStore, type ReadSecretValue } from '@mandor/runner';

import type { SendDeps } from '../../../../../src/main/request/run-send.js';
import { SYNC_TRANSPORT } from '../../../../../src/main/request/sync-transport.js';

/** How a send of a test leaves: straight to the network, on the transport Request wires. */
export function testDialing(readSecret: ReadSecretValue = () => Promise.resolve(null)): SendDeps {
    return {
        readSecret,
        networkFor: () => Promise.resolve({ tls: {} }),
        transport: SYNC_TRANSPORT,
        oauth: { store: memoryTokenStore() },
    };
}
