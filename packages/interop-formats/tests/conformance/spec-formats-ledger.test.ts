import { beforeAll, describe, expect, it } from 'vitest';

import { asyncapiFormat, openapiFormat } from '../../src/index.js';
import { ASYNCAPI_LOSSES } from './losses/asyncapi-losses.js';
import { OPENAPI_LOSSES } from './losses/openapi-losses.js';
import { LEDGER_CHECKS, ledgerFindingsOf } from './support/ledger-checks.js';
import type { LedgerCase, LedgerFindings } from './support/ledger.js';
import { placedByName } from './support/placed-by-name.js';

/**
 * Each specification format in each app that lists it in its `main/formats.ts`, with what it
 * declares to lose there. A specification has no tree: its levels and items are compared by name.
 */
const CASES: LedgerCase[] = [
    { format: openapiFormat, app: 'sync', rows: OPENAPI_LOSSES },
    { format: asyncapiFormat, app: 'async', rows: ASYNCAPI_LOSSES },
];

describe.each(CASES)('what $format.label loses in $app, against what it declares', (held) => {
    let findings: LedgerFindings;

    beforeAll(async () => {
        findings = await ledgerFindingsOf(held, placedByName);
    });

    it.each(LEDGER_CHECKS)('$asks', ({ gap }) => {
        expect(findings[gap]).toEqual([]);
    });
});
