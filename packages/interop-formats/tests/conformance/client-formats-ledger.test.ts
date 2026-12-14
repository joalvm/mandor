import type { InteropFormat, WorkspaceData } from '@mandor/interop-core';
import type { WorkspaceKind } from '@mandor/schema';
import { beforeAll, describe, expect, it } from 'vitest';

import { brunoFormat, insomniaFormat, postmanFormat } from '../../src/index.js';
import { FULL_ASYNC_WORKSPACE } from './full-async-workspace.js';
import { FULL_SYNC_WORKSPACE } from './full-sync-workspace.js';
import { BRUNO_ASYNC_LOSSES, BRUNO_SYNC_LOSSES } from './losses/bruno-losses.js';
import { INSOMNIA_ASYNC_LOSSES, INSOMNIA_SYNC_LOSSES } from './losses/insomnia-losses.js';
import { POSTMAN_LOSSES } from './losses/postman-losses.js';
import { ledgerOf, type LedgerFindings } from './support/ledger.js';
import type { LossRow } from './support/loss-path.js';

const SAMPLES: Record<WorkspaceKind, WorkspaceData> = {
    sync: FULL_SYNC_WORKSPACE,
    async: FULL_ASYNC_WORKSPACE,
};

type Case = { format: InteropFormat; app: WorkspaceKind; rows: readonly LossRow[] };

/** Each format in each app that lists it in its `main/formats.ts`, with what it declares to lose there. */
const CASES: readonly Case[] = [
    { format: postmanFormat, app: 'sync', rows: POSTMAN_LOSSES },
    { format: insomniaFormat, app: 'sync', rows: INSOMNIA_SYNC_LOSSES },
    { format: insomniaFormat, app: 'async', rows: INSOMNIA_ASYNC_LOSSES },
    { format: brunoFormat, app: 'sync', rows: BRUNO_SYNC_LOSSES },
    { format: brunoFormat, app: 'async', rows: BRUNO_ASYNC_LOSSES },
];

describe.each(CASES)('what $format.label loses in $app, against what it declares', (held) => {
    let findings: LedgerFindings;

    beforeAll(async () => {
        findings = await ledgerOf(held.format, held.app, SAMPLES[held.app], held.rows);
    });

    it('declares every difference between the sample and what is read back', () => {
        expect(findings.undeclared).toEqual([]);
    });

    it('declares nothing that does not happen', () => {
        expect(findings.unneeded).toEqual([]);
    });

    it('has the format say every note, and the import every degradation, a row answers with', () => {
        expect(findings.unsaid).toEqual([]);
    });

    it('shows every note of a row on a node of the outline of the sample', () => {
        expect(findings.unshown).toEqual([]);
    });
});
