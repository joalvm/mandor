import type { DegradationCode, OutlineLoss } from '@mandor/interop-core';

import { at, type LossRow } from '../support/loss-path.js';

type Answer = { note: OutlineLoss } | { degradation: DegradationCode };

const REQUEST = 'collections[].…items[].body';

/** A field of a request, as the request holds it and as an example of it answers with. */
function ofRequest(suffix: string, answer: Answer): LossRow[] {
    return [
        { path: at(`${REQUEST}.${suffix}`), ...answer },
        { path: at(`${REQUEST}.examples[].request.${suffix}`), ...answer },
    ];
}

function row(template: string, answer: Answer): LossRow {
    return { path: at(template), ...answer };
}

/** The rows of a table of a request that Postman has no place for the type, the schema or the demand of. */
const TABLES = ['query', 'headers', 'pathParams', 'body.fields'] as const;

/**
 * What Postman does not keep of the sample of Request, field family by field family: every one is
 * a difference between the sample and what is read back, and every one is a loss the format
 * declares, in an outline note before the export or in a degradation when it is read.
 */
export const POSTMAN_LOSSES: readonly LossRow[] = [
    ...TABLES.flatMap((table) => [
        ...ofRequest(`${table}[].meta`, { note: 'lineDetailsDropped' }),
        ...ofRequest(`${table}[].required`, { note: 'lineDetailsDropped' }),
        ...ofRequest(`${table}[].schema`, { note: 'schemasDropped' }),
    ]),
    ...ofRequest('body.fields[].value', { degradation: 'fileFieldToCopy' }),
    ...ofRequest('body.file', { degradation: 'fileToCopy' }),
    ...ofRequest('graphql.operationName', { note: 'operationNameDropped' }),
    row(`${REQUEST}.auth.prefix`, { note: 'authDetailsDropped' }),
    row(`${REQUEST}.auth.in`, { note: 'authDetailsDropped' }),
    row(`${REQUEST}.bodySchema`, { note: 'schemasDropped' }),
    row(`${REQUEST}.examples[].schema`, { note: 'schemasDropped' }),
    // An answer that does not say a type Postman has no preview for gets the header that says it.
    row(`${REQUEST}.examples[].headers`, { note: 'exampleTypeAsHeader' }),
    row(`${REQUEST}.schema`, { note: 'graphqlSchemaDropped' }),
    row(`${REQUEST}.examples[].cookies[].sameSite`, { note: 'exampleDetailsDropped' }),
    row(`${REQUEST}.examples[].request.settings`, { note: 'exampleDetailsDropped' }),
    row(`${REQUEST}.settings.maxResponseSizeMiB`, { note: 'settingsDropped' }),
    row(`${REQUEST}.settings.timeoutMs`, { note: 'settingsDropped' }),
    row(`${REQUEST}.settings.tlsMaxVersion`, { note: 'settingsDropped' }),
    row(`${REQUEST}.settings.tlsMinVersion`, { note: 'settingsDropped' }),
    row('collections[].…items[].tags', { note: 'tagsDropped' }),
    row(`${REQUEST}.headers`, { note: 'headersCopied' }),
    row(`${REQUEST}.headers[+]`, { note: 'headersCopied' }),
    row(`${REQUEST}.examples[].request.headers[+]`, { note: 'headersCopied' }),
    row('collections[].…settings.headers', { note: 'headersCopied' }),
    row('auth', { note: 'authMovedDown' }),
    row('collections[].settings.auth', { note: 'authMovedDown' }),
    row('docs', { note: 'noWorkspaceNotes' }),
    row('graphqlSchemas', { note: 'graphqlSchemaDropped' }),
    row('name', { note: 'workspaceNameDropped' }),
];
