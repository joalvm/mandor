import type { WorkspaceData } from '@mandor/interop-core';
import type { WorkspaceKind } from '@mandor/schema';

import { FULL_ASYNC_WORKSPACE } from '../full-async-workspace.js';
import { FULL_SYNC_WORKSPACE } from '../full-sync-workspace.js';
import { ledgerOf, type LedgerCase, type LedgerFindings, type LedgerView } from './ledger.js';

const SAMPLES: Record<WorkspaceKind, WorkspaceData> = {
    sync: FULL_SYNC_WORKSPACE,
    async: FULL_ASYNC_WORKSPACE,
};

/**
 * The four things a ledger asks of a format in an app, each a test of its own, and the findings
 * each one wants empty: every difference between the full sample and what is read back has a
 * row, every row has a difference, the format and the import say what each row answers with, and
 * the outline shows each note on a node.
 */
export const LEDGER_CHECKS: readonly { asks: string; gap: keyof LedgerFindings }[] = [
    {
        asks: 'declares every difference between the sample and what is read back',
        gap: 'undeclared',
    },
    { asks: 'declares nothing that does not happen', gap: 'unneeded' },
    {
        asks: 'has the format say every note, and the import every degradation, a row answers with',
        gap: 'unsaid',
    },
    { asks: 'shows every note of a row on a node of the outline of the sample', gap: 'unshown' },
];

/**
 * What the ledger of a format in an app finds against the full sample of that app. A format with
 * no tree to keep says how its workspaces are laid out for the comparison.
 */
export function ledgerFindingsOf(held: LedgerCase, view?: LedgerView): Promise<LedgerFindings> {
    return ledgerOf(held, SAMPLES[held.app], view);
}
