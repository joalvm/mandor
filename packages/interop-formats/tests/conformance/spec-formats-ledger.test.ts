import { asyncapiFormat, openapiFormat } from '../../src/index.js';
import { ASYNCAPI_LOSSES } from './losses/asyncapi-losses.js';
import { OPENAPI_LOSSES } from './losses/openapi-losses.js';
import { describeLedgers } from './support/ledger-suite.js';
import { placedByName } from './support/placed-by-name.js';

/**
 * Each specification format in each app that lists it in its `main/formats.ts`, with what it
 * declares to lose there. A specification has no tree: its levels and items are compared by name.
 */
describeLedgers(
    [
        { format: openapiFormat, app: 'sync', rows: OPENAPI_LOSSES },
        { format: asyncapiFormat, app: 'async', rows: ASYNCAPI_LOSSES },
    ],
    placedByName,
);
