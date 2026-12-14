import {
    type CollectionItem,
    currentItemOf,
    GRAPHQL_REQUEST_ITEM_KIND,
    httpSendOf,
    MESSAGE_ITEM_KIND,
    REQUEST_ITEM_KIND,
    requestItemBody,
    sendableItemOf,
} from '@mandor/schema';
import { z } from 'zod';

import type { OutlineLoss } from './outline-kind.js';
import { detailLossesOf, type LostDetails } from './unkept-details.js';
import { ownScriptsLossOf, type LevelNote, type UnkeptLevels } from './unkept-parts.js';

/**
 * What a row needs to know of a request. A request that does not read is not the outline's to
 * refuse, so what cannot be read counts as not held.
 */
const requestPartsSchema = z.object({
    body: z.object({ type: z.string() }).default({ type: 'none' }).catch({ type: 'none' }),
    bodySchema: z.string().default('').catch(''),
    responseSchemas: z.record(z.string(), z.unknown()).default({}).catch({}),
    examples: z
        .array(z.object({ schema: z.string().default('').catch('') }).catch({ schema: '' }))
        .default([])
        .catch([]),
    settings: z.record(z.string(), z.unknown()).default({}).catch({}),
    scripts: z.record(z.string(), z.unknown()).default({}).catch({}),
});

const messagePartsSchema = z.object({
    channel: z.string().default('').catch(''),
    description: z.string().default('').catch(''),
    schema: z.string().default('').catch(''),
    expectAck: z.unknown().optional(),
});

function settingsLossOf(settings: Record<string, unknown>, unkept: UnkeptLevels): OutlineLoss[] {
    const kept = unkept.request?.settingsKept;

    if (kept === undefined) {
        return [];
    }

    const held = Object.entries(settings).filter(([, value]) => value !== undefined);

    return held.some(([key]) => !kept.some((name) => name === key)) ? ['settingsDropped'] : [];
}

/** Whether the request holds a JSON Schema, of its body or of any answer. */
function holdsSchemas(parts: z.output<typeof requestPartsSchema>): boolean {
    return (
        parts.bodySchema !== '' ||
        Object.keys(parts.responseSchemas).length > 0 ||
        parts.examples.some(({ schema }) => schema !== '')
    );
}

function exampleLossesOf(
    parts: z.output<typeof requestPartsSchema>,
    unkept: UnkeptLevels,
): (OutlineLoss | undefined)[] {
    if (parts.examples.length === 0) {
        return [];
    }

    return [unkept.request?.examples, ...graphqlLossOf(parts, unkept)];
}

function graphqlLossOf(
    { body }: z.output<typeof requestPartsSchema>,
    unkept: UnkeptLevels,
): (OutlineLoss | undefined)[] {
    if (body.type !== 'graphql') {
        return [];
    }

    return [unkept.request?.graphqlExamples];
}

/**
 * The body a request leaves with: a GraphQL request, or an old request with a GraphQL body sent by
 * POST, says what it loses as the POST it sends. Any other reads as the item holds it now.
 */
function sentBodyOf(item: CollectionItem): Record<string, unknown> {
    const { kind, fields } = currentItemOf(item.kind, item.body);
    const sendable =
        kind === GRAPHQL_REQUEST_ITEM_KIND
            ? sendableItemOf(kind, { ...fields, name: item.name })
            : undefined;

    return sendable === undefined ? fields : requestItemBody(httpSendOf(sendable));
}

/** What the format says of the details of a row, by what it says of schemas and of each detail. */
function lostOf({ request }: UnkeptLevels): LostDetails {
    const lineSchema = request?.schemas === undefined ? {} : { lineSchema: request.schemas };

    return { ...lineSchema, ...request?.lost };
}

function requestLossesOf(item: CollectionItem, unkept: UnkeptLevels): (OutlineLoss | undefined)[] {
    const parts = requestPartsSchema.parse(sentBodyOf(item));
    const { settings, scripts } = parts;
    const { fields } = currentItemOf(item.kind, item.body);

    return [
        ...(item.tags.length > 0 ? [unkept.request?.tags] : []),
        ...exampleLossesOf(parts, unkept),
        ...(holdsSchemas(parts) ? [unkept.request?.schemas] : []),
        ...settingsLossOf(settings, unkept),
        ...ownScriptsLossOf(scripts, unkept),
        ...detailLossesOf(fields, lostOf(unkept)),
    ];
}

function messageLossesOf(item: CollectionItem, unkept: UnkeptLevels): (OutlineLoss | undefined)[] {
    const { channel, description, schema, expectAck } = messagePartsSchema.parse(item.body);
    const hasDetails = [channel, description, schema].some((text) => text !== '');

    return [
        unkept.message?.byName,
        ...(hasDetails || expectAck !== undefined ? [unkept.message?.details] : []),
    ];
}

const LOSSES = new Map([
    [REQUEST_ITEM_KIND, requestLossesOf],
    [GRAPHQL_REQUEST_ITEM_KIND, requestLossesOf],
    [MESSAGE_ITEM_KIND, messageLossesOf],
]);

/** What the format loses of this item, the row's to say; the item still leaves. */
export function itemNoteOf(item: CollectionItem, unkept: UnkeptLevels): LevelNote {
    const losses = (LOSSES.get(item.kind)?.(item, unkept) ?? []).filter(
        (loss) => loss !== undefined,
    );

    return losses.length === 0 ? {} : { unkept: [...new Set(losses)] };
}
