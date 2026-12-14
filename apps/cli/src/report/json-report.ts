import { type CollectionRun, collectionRunSchema, redactMessage } from '@mandor/runner';
import { z } from 'zod';

/**
 * The version of the document a program reads: a field added keeps it, a field removed or
 * changed in its meaning raises it. Programs read it first, before anything else.
 */
const REPORT_VERSION = 1;

/** The document `--json` writes and the report file holds: the run, behind its version. */
export const runReportSchema = collectionRunSchema.extend({
    reportVersion: z.literal(REPORT_VERSION),
});

/** The run as JSON, in the shape `runReportSchema` gives it, with every secret hidden. */
export function jsonReport(run: CollectionRun): string {
    const report: z.infer<typeof runReportSchema> = { reportVersion: REPORT_VERSION, ...run };

    return `${JSON.stringify(redactMessage(report), null, 2)}\n`;
}
