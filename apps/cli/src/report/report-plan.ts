import { join } from 'node:path';

import type { CliIo, Output } from '../cli/cli-io.js';
import { UsageError } from '../cli/usage-error.js';

const DOCUMENTS = ['json', 'junit'] as const;

/** A reporter that writes the run as a document. */
export type DocumentReporter = (typeof DOCUMENTS)[number];

/** The file each document is written to inside `--out`: names a CI step can count on. */
const FILES: Record<DocumentReporter, string> = {
    json: 'mandor-results.json',
    junit: 'mandor-junit.xml',
};

/** A document of a run, and the file it goes to; null for stdout. */
export type ReportDocument = { reporter: DocumentReporter; path: string | null };

/** Where the reports of a run go: the terminal report to a stream, or nowhere; the documents apart. */
export type ReportPlan = { terminal: Output | null; documents: ReportDocument[] };

function isDocument(name: string): name is DocumentReporter {
    return DOCUMENTS.some((reporter) => reporter === name);
}

function reportersOf(names: readonly string[]): DocumentReporter[] {
    const unknown = names.find((name) => !isDocument(name));

    if (unknown !== undefined) {
        throw new UsageError(
            `Unknown reporter "${unknown}". The reporters: ${DOCUMENTS.join(', ')}.`,
        );
    }

    return DOCUMENTS.filter((reporter) => names.includes(reporter));
}

/** The files written into `--out`: the ones `--reporter` names, or every one when it names none. */
function filesOf(chosen: readonly DocumentReporter[], out: string | null): ReportDocument[] {
    if (out === null) {
        return [];
    }

    return (chosen.length === 0 ? DOCUMENTS : chosen).map((reporter) => ({
        reporter,
        path: join(out, FILES[reporter]),
    }));
}

/**
 * Works out where each report goes before anything runs. The terminal report goes to stdout,
 * unless `--json` gives stdout to one JSON document for a program; `--out` writes the files a
 * CI job keeps, every one or those `--reporter` names.
 */
export function reportPlan(
    { json, reporters, out }: { json: boolean; reporters: readonly string[]; out: string | null },
    io: Pick<CliIo, 'out'>,
): ReportPlan {
    const chosen = reportersOf(reporters);
    const stdout: ReportDocument[] = json ? [{ reporter: 'json', path: null }] : [];

    if (out === null && chosen.length > 0) {
        throw new UsageError('--reporter names the files --out writes: pass --out <dir>.');
    }

    return { terminal: json ? null : io.out, documents: [...stdout, ...filesOf(chosen, out)] };
}
