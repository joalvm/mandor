import { type CollectionRun, redactMessage } from '@mandor/runner';

/** The run as JSON, in the shape `collectionRunSchema` gives it, with every secret hidden. */
export function jsonReport(run: CollectionRun): string {
    return `${JSON.stringify(redactMessage(run), null, 2)}\n`;
}
