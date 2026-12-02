import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { type CollectionRun, redactedText } from '@mandor/runner';

import type { Output } from '../cli/cli-io.js';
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

/**
 * Writes each document of a run: into its file, its folder made first, or to stdout. A file is
 * redacted at the write, the last hand before an artifact others download, as stdout is where
 * the program opens it.
 */
export async function writeReports(
    documents: readonly ReportDocument[],
    run: CollectionRun,
    out: Output,
): Promise<void> {
    await Promise.all(
        documents.map(({ reporter, path }) => written(RENDER[reporter](run), path, out)),
    );
}
