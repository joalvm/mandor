import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import { settledMemory } from '../../../../packages/host/tests/support/memory-drift.js';
import {
    measureStarts,
    type WaitUntil,
} from '../../../../packages/host/tests/support/measure-start.js';
import { readStartup } from '../../../../packages/host/tests/support/startup-line.js';
import { BUDGETS, HOSTED_WINDOW_READY_MS, type StartBudget } from './support/budgets.js';
import { describeRetainers, heapRetainers } from './support/heap-retainers.js';
import { launch, makeSandbox } from './support/launch-app.js';

// skip-policy: macOS e2e runs by label only; no budget was measured there
test.skip(process.platform === 'darwin', 'macOS e2e runs by label only; no budget was measured');

/**
 * Every figure against its ceiling, each one reported even when another is over. The time of a
 * hosted runner has a ceiling of its own: its machines are not the container the rest was
 * measured in.
 */
function expectInsideBudget(measured: StartBudget): void {
    const budget = BUDGETS[process.platform];

    if (budget === undefined) {
        return;
    }

    const readyCeiling =
        process.env['CI'] === undefined
            ? budget.windowReadyMs
            : HOSTED_WINDOW_READY_MS[process.platform];

    if (readyCeiling !== undefined) {
        expect.soft(measured.windowReadyMs).toBeLessThanOrEqual(readyCeiling);
    }

    expect.soft(measured.workingSetMb).toBeLessThanOrEqual(budget.workingSetMb);
    expect.soft(measured.heapUsedMb).toBeLessThanOrEqual(budget.heapUsedMb);
    expect.soft(measured.mainHeapUsedMb).toBeLessThanOrEqual(budget.mainHeapUsedMb);
    expect.soft(measured.domNodes).toBeLessThanOrEqual(budget.domNodes);
}

const until: WaitUntil = (ready) => expect.poll(ready).toBe(true);

/** The share of the heap ceiling past which the report says who holds the heap. */
const RETAINERS_ABOVE = 0.9;

/**
 * Past 90 % of the heap ceiling, one more start, taken to rest like the measured ones, and a
 * snapshot of its heap: the report then says who holds it, and the next ceiling that breaks is
 * not a search from nothing.
 */
async function reportRetainers(
    measured: StartBudget,
    userDataDir: string,
    defaultRepoRoot: string,
): Promise<void> {
    const ceiling = BUDGETS[process.platform]?.heapUsedMb;

    if (ceiling === undefined || measured.heapUsedMb <= ceiling * RETAINERS_ABOVE) {
        return;
    }

    await rm(join(userDataDir, 'mandor.log'), { force: true });

    const { app, page } = await launch(userDataDir, defaultRepoRoot);

    try {
        await until(async () => ((await readStartup(userDataDir))?.['window-ready'] ?? 0) > 0);
        await settledMemory(app, page, until);

        const text = describeRetainers(await heapRetainers(page));

        await test.info().attach('heap-retainers', { body: text, contentType: 'text/plain' });
        console.log(`heap retainers on ${process.platform}:\n${text}`);
    } finally {
        await app.close();
    }
}

test('a start of the app and the window at rest stay inside the budget', async () => {
    const { defaultRepoRoot, root, userDataDir } = await makeSandbox();

    try {
        const measured = await measureStarts(
            userDataDir,
            () => launch(userDataDir, defaultRepoRoot),
            until,
        );

        test.info().annotations.push({ type: 'measured', description: JSON.stringify(measured) });
        // The line reporter prints no annotation, and a new ceiling is read from the log of the CI.
        console.log(`measured on ${process.platform}: ${JSON.stringify(measured)}`);
        await reportRetainers(measured, userDataDir, defaultRepoRoot);
        expectInsideBudget(measured);
    } finally {
        await rm(root, { force: true, maxRetries: 10, recursive: true });
    }
});
