import { constants } from 'node:fs';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { type CollectionRun, redactedText } from '@mandor/runner';

import type { Output } from '../cli/cli-io.js';
import { UsageError } from '../cli/usage-error.js';
import { jsonReport } from './json-report.js';
import { junitReport } from './junit-report.js';
import type { DocumentReporter, ReportDocument } from './report-plan.js';

const RENDER: Record<DocumentReporter, (run: CollectionRun) => string> = {
    json: jsonReport,
    junit: junitReport,
};

async function written(text: string, path: string | null, out: Output): Promise<void> {
    if (path === null) {
        out.write(text);

        return;
    }

    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, redactedText(text), 'utf8');
}

/** What the system answered when a folder could not be made or written: its code, or its words. */
function reasonOf(error: unknown): string {
    if (error instanceof Error && 'code' in error && typeof error.code === 'string') {
        return error.code;
    }

    return String(error);
}

async function writableFolder(folder: string): Promise<void> {
    try {
        await mkdir(folder, { recursive: true });
        await access(folder, constants.W_OK);
    } catch (error) {
        throw new UsageError(`--out cannot hold the reports: ${folder} (${reasonOf(error)}).`);
    }
}

/**
 * Makes the folders the documents of a run go to, and refuses one that cannot take a file. It
 * comes before the first request: a run cannot be taken back, and its reports lost after it.
 */
export async function makeReportFolders(documents: readonly ReportDocument[]): Promise<void> {
    const folders = new Set(
        documents.flatMap(({ path }) => (path === null ? [] : [dirname(path)])),
    );

    await Promise.all([...folders].map(writableFolder));
}

/**
 * Writes each document of a run: into its file, its folder made first, or to stdout. A file is
 * redacted at the write, the last hand before an artifact others download, as stdout is where
 * the program opens it. A document that fails is told once every other one is whole: the program
 * leaves as soon as this answers, and would cut a write still on its way.
 */
export async function writeReports(
    documents: readonly ReportDocument[],
    run: CollectionRun,
    out: Output,
): Promise<void> {
    const settled = await Promise.allSettled(
        documents.map(({ reporter, path }) => written(RENDER[reporter](run), path, out)),
    );
    const failed = settled.find((one) => one.status === 'rejected');

    if (failed !== undefined) {
        throw failed.reason;
    }
}
