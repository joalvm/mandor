import { z } from 'zod';

import type { OutlineLoss } from './outline-kind.js';

/**
 * What a request holds that a format may have no place for, each one a thing the format either
 * keeps or loses: a row of a table has a description, a type and whether the document asks for
 * it; an auth has a prefix and a place; and so on.
 */
const REQUEST_DETAILS = [
    'authCookie',
    'authPlace',
    'authPrefix',
    'cookieSameSite',
    'exampleAuth',
    'exampleSettings',
    'graphqlSchema',
    'lineDescription',
    'lineMeta',
    'lineRequired',
    'lineSchema',
    'operationName',
    'pathParamDescription',
    'pathParamOff',
] as const;

type RequestDetail = (typeof REQUEST_DETAILS)[number];

/** What a format says of each detail it loses. A detail not named here is kept. */
export type LostDetails = Partial<Record<RequestDetail, OutlineLoss>>;

/** What a table row says beyond its key and value; one that does not read says nothing. */
const lineSchema = z
    .object({
        enabled: z.boolean().default(true).catch(true),
        description: z.string().default('').catch(''),
        meta: z.unknown().optional(),
        required: z.boolean().optional().catch(undefined),
        schema: z.string().default('').catch(''),
    })
    .catch({ enabled: true, description: '', schema: '' });

const linesSchema = z.array(lineSchema).default([]).catch([]);

const text = z.string().default('').catch('');

/** What a request, or what an example changes of it, holds of what formats lose. */
const partsSchema = z.object({
    query: linesSchema,
    headers: linesSchema,
    pathParams: linesSchema,
    body: z.object({ fields: linesSchema }).catch({ fields: [] }),
    auth: z.object({ type: text, in: text, prefix: text }).catch({ type: '', in: '', prefix: '' }),
    graphql: z.object({ operationName: text }).catch({ operationName: '' }),
    settings: z.record(z.string(), z.unknown()).catch({}),
});

type Parts = z.output<typeof partsSchema>;

const NO_PARTS: Parts = {
    query: [],
    headers: [],
    pathParams: [],
    body: { fields: [] },
    auth: { type: '', in: '', prefix: '' },
    graphql: { operationName: '' },
    settings: {},
};

const requestSchema = z
    .object({
        schema: text,
        examples: z
            .array(
                z
                    .object({
                        cookies: z
                            .array(z.object({ sameSite: z.string().optional().catch(undefined) }))
                            .default([])
                            .catch([]),
                        request: partsSchema.default(NO_PARTS).catch(NO_PARTS),
                    })
                    .catch({ cookies: [], request: NO_PARTS }),
            )
            .default([])
            .catch([]),
    })
    .and(partsSchema);

type Held = z.output<typeof requestSchema>;

type Line = z.output<typeof lineSchema>;

/** Every row of every table a request, or an example of it, keeps. */
function linesOf({ query, headers, pathParams, body }: Parts): Line[] {
    return [...query, ...headers, ...pathParams, ...body.fields];
}

/** The request as it is, and the changes each example makes to it. */
function partsOf(held: Held): Parts[] {
    return [held, ...held.examples.map(({ request }) => request)];
}

function someLine(held: Held, hasIt: (line: Line) => boolean): boolean {
    return partsOf(held).some((parts) => linesOf(parts).some(hasIt));
}

/** One test per detail: whether the request holds it. */
const HOLDS: Readonly<Record<RequestDetail, (held: Held) => boolean>> = {
    authCookie: (held) => partsOf(held).some(({ auth }) => auth.in === 'cookie'),
    authPlace: (held) => partsOf(held).some(({ auth }) => auth.in === 'subprotocol'),
    authPrefix: (held) => partsOf(held).some(({ auth }) => auth.prefix !== ''),
    cookieSameSite: (held) =>
        held.examples.some(({ cookies }) => cookies.some(({ sameSite }) => sameSite !== undefined)),
    exampleAuth: (held) => held.examples.some(({ request }) => request.auth.type !== ''),
    exampleSettings: (held) =>
        held.examples.some(({ request }) => Object.keys(request.settings).length > 0),
    graphqlSchema: (held) => held.schema !== '',
    lineDescription: (held) => someLine(held, ({ description }) => description !== ''),
    lineMeta: (held) => someLine(held, ({ meta }) => meta !== undefined),
    lineRequired: (held) => someLine(held, ({ required }) => required !== undefined),
    lineSchema: (held) => someLine(held, ({ schema }) => schema !== ''),
    operationName: (held) => partsOf(held).some(({ graphql }) => graphql.operationName !== ''),
    pathParamDescription: (held) =>
        partsOf(held).some(({ pathParams }) =>
            pathParams.some(({ description }) => description !== ''),
        ),
    pathParamOff: (held) =>
        partsOf(held).some(({ pathParams }) => pathParams.some(({ enabled }) => !enabled)),
};

/** What the format says of the details of a row: by what it says of schemas, and of each detail. */
export function lostDetailsOf(
    request: { schemas?: OutlineLoss | undefined; lost?: LostDetails | undefined } | undefined,
): LostDetails {
    const ofSchemas = request?.schemas === undefined ? {} : { lineSchema: request.schemas };

    return { ...ofSchemas, ...request?.lost };
}

/**
 * What the format loses of a request that holds the details it names. `fields` is the request as
 * the item keeps it, before it is told as the request it sends.
 */
export function detailLossesOf(
    fields: Record<string, unknown>,
    lost: LostDetails,
): (OutlineLoss | undefined)[] {
    const held = requestSchema.parse(fields);

    return REQUEST_DETAILS.filter(
        (detail) => lost[detail] !== undefined && HOLDS[detail](held),
    ).map((detail) => lost[detail]);
}
