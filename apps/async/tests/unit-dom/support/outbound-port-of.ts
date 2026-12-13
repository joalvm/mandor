import type { OutboundPort } from '../../../src/renderer/outbound/outbound-port.js';

/** The ports of a test that is about a raw frame: the operation side of the port answers nothing. */
export function outboundPortOf(
    port: Pick<OutboundPort, 'send' | 'subscribe' | 'targets'>,
): OutboundPort {
    return {
        createTarget: () => Promise.resolve(null),
        startOperation: () => Promise.resolve(false),
        ...port,
    };
}
