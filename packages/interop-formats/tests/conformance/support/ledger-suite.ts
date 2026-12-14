import type { WorkspaceData } from '@mandor/interop-core';
import type { WorkspaceKind } from '@mandor/schema';
import { beforeAll, describe, expect, it } from 'vitest';

import { FULL_ASYNC_WORKSPACE } from '../full-async-workspace.js';
import { FULL_SYNC_WORKSPACE } from '../full-sync-workspace.js';
import { ledgerOf, type LedgerCase, type LedgerFindings, type LedgerView } from './ledger.js';

const SAMPLES: Record<WorkspaceKind, WorkspaceData> = {
    sync: FULL_SYNC_WORKSPACE,
    async: FULL_ASYNC_WORKSPACE,
};

/**
 * The four things a ledger asks of a format in an app, each as a test of its own: every difference
 * between the full sample and what is read back has a row, every row has a difference, the format
 * and the import say what each row answers with, and the outline shows each note on a node. A
 * format with no tree to keep says how its workspaces are laid out for the comparison.
 */
export function describeLedgers(cases: readonly LedgerCase[], view?: LedgerView): void {
    describe.each(cases)('what $format.label loses in $app, against what it declares', (held) => {
        let findings: LedgerFindings;

        beforeAll(async () => {
            findings = await ledgerOf(held, SAMPLES[held.app], view);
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
}
