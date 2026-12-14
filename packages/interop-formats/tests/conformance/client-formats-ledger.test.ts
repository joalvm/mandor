import { brunoFormat, insomniaFormat, postmanFormat } from '../../src/index.js';
import { BRUNO_ASYNC_LOSSES, BRUNO_SYNC_LOSSES } from './losses/bruno-losses.js';
import { INSOMNIA_ASYNC_LOSSES, INSOMNIA_SYNC_LOSSES } from './losses/insomnia-losses.js';
import { POSTMAN_LOSSES } from './losses/postman-losses.js';
import { describeLedgers } from './support/ledger-suite.js';

/** Each client format in each app that lists it in its `main/formats.ts`, with what it declares to lose there. */
describeLedgers([
    { format: postmanFormat, app: 'sync', rows: POSTMAN_LOSSES },
    { format: insomniaFormat, app: 'sync', rows: INSOMNIA_SYNC_LOSSES },
    { format: insomniaFormat, app: 'async', rows: INSOMNIA_ASYNC_LOSSES },
    { format: brunoFormat, app: 'sync', rows: BRUNO_SYNC_LOSSES },
    { format: brunoFormat, app: 'async', rows: BRUNO_ASYNC_LOSSES },
]);
