import type {
    AsyncAPIDocumentInterface,
    MessageInterface,
    OperationInterface,
} from '@asyncapi/parser';
import {
    type InteropOperation,
    type InteropPayloadSchema,
    type InteropSecurityScheme,
    isRecord,
} from '@mandor/interop-core';

import { messageOf } from './map-messages.js';
import { securityNamesOf } from './map-security.js';
import { rawNamed } from './map-servers.js';
import { operationDirection } from './operation-direction.js';
import { unknownKeys } from '../document/unknown-keys.js';

const KNOWN = [
    'operationId',
    'action',
    'message',
    'messages',
    'security',
    'channel',
    'channels',
    'bindings',
    'traits',
    'reply',
];

/**
 * Every operation, with the arrow already flipped — `operationDirection` answers for that — and
 * its first message carrying the payload schema it promised. Security reads from the raw form:
 * the model's requirement shape changes between versions, the written one does not.
 */
export function operationsOf(
    document: AsyncAPIDocumentInterface,
    raw: Record<string, unknown>,
    schemes: Record<string, InteropSecurityScheme>,
    payloadSchemas: Record<string, InteropPayloadSchema>,
): InteropOperation[] {
    return document
        .operations()
        .all()
        .map((operation, index) => {
            const rawOperation = rawOperationOf(raw, operation);
            const fallback = `operacion-${String(index + 1)}`;
            const first = operation.messages().all()[0];
            const message =
                first === undefined
                    ? undefined
                    : messageOf(
                          first,
                          resolvedMessageOf(first),
                          operation.id() ?? fallback,
                          payloadSchemas,
                      );

            return {
                name: operation.id() ?? fallback,
                channel: operation.channels().all()[0]?.id() ?? '',
                direction: operationDirection(operation),
                message,
                security: securityNamesOf(rawOperation?.['security'], schemes),
                extras: rawOperation === undefined ? {} : unknownKeys(rawOperation, KNOWN),
            };
        });
}

/** 3.x keeps operations at the top; 2.x hangs them off the channel under their action. */
function rawOperationOf(
    raw: Record<string, unknown>,
    operation: OperationInterface,
): Record<string, unknown> | undefined {
    const named = rawNamed(raw, 'operations', operation.id());

    if (named !== undefined) {
        return named;
    }

    const action = operation.action();
    const rawChannel = rawNamed(raw, 'channels', operation.channels().all()[0]?.id());

    if (rawChannel === undefined || (action !== 'publish' && action !== 'subscribe')) {
        return undefined;
    }

    const leaf = rawChannel[action];

    return isRecord(leaf) ? leaf : undefined;
}

/**
 * The message as the document says it once its pointers are followed: an operation points at the
 * message of its channel, and the channel at the one of `components`, so what the message carries
 * is not where the operation is written.
 */
function resolvedMessageOf(message: MessageInterface): Record<string, unknown> | undefined {
    const written: unknown = message.json();

    return isRecord(written) ? written : undefined;
}
