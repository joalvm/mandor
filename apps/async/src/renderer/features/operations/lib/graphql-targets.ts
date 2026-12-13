import { composesOperations } from '../../../operation-composer/composes-operations.js';
import type { OutboundTarget } from '../../../outbound/outbound-port.js';
import { outboundPort } from '../../../outbound/outbound-registry.js';

/** The connections of the workspace an operation can leave through, the live ones first. */
export function graphqlTargets(): OutboundTarget[] {
    return (outboundPort()?.targets() ?? []).filter((target) =>
        composesOperations(target.transport),
    );
}
