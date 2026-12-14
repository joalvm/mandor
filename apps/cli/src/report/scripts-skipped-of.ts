import type { CollectionRun } from '@mandor/runner';

/**
 * The run sent its requests without their scripts (`--no-scripts`): no test ran, so none of them
 * was checked. A run says it from its steps, which each know whether their scripts were left out.
 */
export function scriptsSkippedOf(run: CollectionRun): boolean {
    return run.steps.some((step) => step.scriptsSkipped);
}
