import {
    workspaceDataInScope,
    workspaceOutline,
    type Degradation,
    type InteropFormat,
    type OutlineNode,
    type WorkspaceData,
} from '@mandor/interop-core';
import type { WorkspaceKind } from '@mandor/schema';

import { keyedChanges, type Change } from './keyed-differences.js';
import type { LossRow } from './loss-path.js';
import { readBackWithLosses, scopeOf } from './read-back.js';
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

function unshownBy(
    format: InteropFormat,
    rows: readonly LossRow[],
    pieces: readonly WorkspaceData[],
): string[] {
    const shown = new Set(
        pieces.flatMap((data) =>
            workspaceOutline(data, format.unwritten, format.unkept).flatMap(shownIn),
        ),
    );

    return rows
        .filter((row) => 'note' in row && !shown.has(row.note))
        .map((row) => String(row.path));
}

/**
 * What the app writes of a sample in one go: the workspace whole for a format that carries it, and
 * for a specification the one collection each of its doors opens on, cut the way that door cuts it.
 */
function exportsOf(format: InteropFormat, sample: WorkspaceData): WorkspaceData[] {
    if (scopeOf(format) === 'workspace') {
        return [sample];
    }

    return sample.collections.map((collection) =>
        workspaceDataInScope({ ...sample, collections: [collection] }, 'collection'),
    );
}

/** What a side holds at a place, short enough for a line of a report. */
function shortOf(value: unknown): string {
    const text = value === undefined ? 'nothing' : JSON.stringify(value);

    return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

/** A difference as the report says it: where, and what each side holds there. */
function toldAs({ path, was, now }: Change): string {
    return `${path}  ${shortOf(was)} => ${shortOf(now)}`;
}

/** How a workspace is laid out for the comparison: as it is, unless the format has no tree to keep. */
export type LedgerView = (data: WorkspaceData) => unknown;

function asItIs(data: WorkspaceData): WorkspaceData {
    return data;
}

/** A format in an app that lists it, with what the format declares to lose there. */
export type LedgerCase = { format: InteropFormat; app: WorkspaceKind; rows: readonly LossRow[] };

/**
 * The sample written with a format, read back, and every difference set against the rows that
 * declare it: each difference by a row, each row by a difference, each note by the format, and
 * each note shown to the person on the node it belongs to.
 */
export async function ledgerOf(
    { format, app, rows }: LedgerCase,
    sample: WorkspaceData,
    view: LedgerView = asItIs,
): Promise<LedgerFindings> {
    const pieces = exportsOf(format, sample);
    const reads = await Promise.all(
        pieces.map(async (piece) => ({
            piece,
            read: await readBackWithLosses(format, app, piece),
        })),
    );
    const changes = reads.flatMap(({ piece, read }) =>
        keyedChanges(view(withoutSecretValues(piece)), view(withoutSecretValues(read.data))),
    );

    return {
        undeclared: changes
            .filter(({ path }) => !rows.some((row) => row.path.test(path)))
            .map(toldAs),
        unneeded: rows
            .filter((row) => !changes.some(({ path }) => row.path.test(path)))
            .map((row) => String(row.path)),
        unsaid: unsaidBy(
            format,
            rows,
            reads.flatMap(({ read }) => read.degradations),
        ),
        unshown: unshownBy(format, rows, pieces),
    };
}
