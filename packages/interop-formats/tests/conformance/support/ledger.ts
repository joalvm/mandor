import {
    workspaceOutline,
    type Degradation,
    type InteropFormat,
    type OutlineNode,
    type WorkspaceData,
} from '@mandor/interop-core';
import type { WorkspaceKind } from '@mandor/schema';

import { keyedDifferences } from './keyed-differences.js';
import type { LossRow } from './loss-path.js';
import { readBackWithLosses } from './read-back.js';
import { withoutSecretValues } from './without-secrets.js';

/** What a ledger finds wrong, each as the lines a person would read to fix it. */
export type LedgerFindings = {
    /** A difference no row names: the format lost something and said nothing. */
    undeclared: string[];
    /** A row no difference needs: a loss declared that does not happen. */
    unneeded: string[];
    /** A row whose note the format does not declare, or whose degradation the import never said. */
    unsaid: string[];
    /** A row whose note is declared but the outline of the sample does not show on any node. */
    unshown: string[];
};

/** Every word of the notes a format declares: a note of a level, of a kind, of a request. */
function wordsOf(value: unknown): string[] {
    if (typeof value === 'string') {
        return [value];
    }

    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return [];
    }

    return Object.values(value).flatMap(wordsOf);
}

/** The notes a format declares, in its two tables; naming the settings it keeps declares the rest lost. */
function declaredNotes(format: InteropFormat): Set<string> {
    const notes = new Set(wordsOf({ unwritten: format.unwritten, unkept: format.unkept }));

    if (format.unkept.request?.settingsKept !== undefined) {
        notes.add('settingsDropped');
    }

    if (format.unkept.writesScripts !== undefined) {
        notes.add('scriptsNotCarried');
    }

    return notes;
}

function shownIn(node: OutlineNode): string[] {
    return [
        ...(node.reason === undefined || node.reason === '' ? [] : [node.reason]),
        ...(node.unkept ?? []),
        ...node.children.flatMap(shownIn),
    ];
}

function isSaid(row: LossRow, degradations: readonly Degradation[]): boolean {
    return 'degradation' in row && degradations.some(({ code }) => code === row.degradation);
}

function unsaidBy(
    format: InteropFormat,
    rows: readonly LossRow[],
    degradations: readonly Degradation[],
): string[] {
    const declared = declaredNotes(format);

    return rows
        .filter((row) => ('note' in row ? !declared.has(row.note) : !isSaid(row, degradations)))
        .map((row) => String(row.path));
}

function unshownBy(format: InteropFormat, rows: readonly LossRow[], data: WorkspaceData): string[] {
    const shown = new Set(workspaceOutline(data, format.unwritten, format.unkept).flatMap(shownIn));

    return rows
        .filter((row) => 'note' in row && !shown.has(row.note))
        .map((row) => String(row.path));
}

/**
 * The sample written with a format, read back, and every difference set against the rows that
 * declare it: each difference by a row, each row by a difference, each note by the format, and
 * each note shown to the person on the node it belongs to.
 */
export async function ledgerOf(
    format: InteropFormat,
    app: WorkspaceKind,
    sample: WorkspaceData,
    rows: readonly LossRow[],
): Promise<LedgerFindings> {
    const read = await readBackWithLosses(format, app, sample);
    const differences = keyedDifferences(
        withoutSecretValues(sample),
        withoutSecretValues(read.data),
    );

    return {
        undeclared: differences.filter((path) => !rows.some((row) => row.path.test(path))),
        unneeded: rows
            .filter((row) => !differences.some((path) => row.path.test(path)))
            .map((row) => String(row.path)),
        unsaid: unsaidBy(format, rows, read.degradations),
        unshown: unshownBy(format, rows, sample),
    };
}
