import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import { describeRetainers, heapRetainers, type SnapshotPage } from './heap-retainers.js';
import { settledMemory, type PointedPage, type WaitUntil } from './memory-drift.js';
import type { MeasuredApp, MemorySample } from './process-memory.js';
import { readStartup } from './startup-line.js';

export type { WaitUntil } from './memory-drift.js';

/** What a start of the app costs: the moment the window was ready, and the memory it rests at. */
export type StartMeasure = {
    memory: MemorySample;
    windowReadyMs: number;
};

type Opened<Page> = {
    app: MeasuredApp & { close: () => Promise<void> };
    page: Page;
};

/**
 * One start of the app, handed over once its window says it is ready, and closed after. The log
 * is emptied first so the start it tells about is this one and not an earlier one.
 */
async function withStartedApp<Page, Result>(
    userDataDir: string,
    open: () => Promise<Opened<Page>>,
    until: WaitUntil,
    use: (opened: Opened<Page>, windowReadyMs: number) => Promise<Result>,
): Promise<Result> {
    await rm(join(userDataDir, 'mandor.log'), { force: true });

    const opened = await open();

    try {
        let windowReadyMs = 0;

        await until(async () => {
            windowReadyMs = (await readStartup(userDataDir))?.['window-ready'] ?? 0;

            return windowReadyMs > 0;
        });

        return await use(opened, windowReadyMs);
    } finally {
        await opened.app.close();
    }
}

/**
 * One start of the app, measured. The memory is read once the window is at rest: two readings in
 * a row that agree on the DOM and the heap, which waits for what is still settling (a tooltip, a
 * focus ring) without a clock.
 */
export function measureStart<Page extends PointedPage<Page>>(
    userDataDir: string,
    open: () => Promise<Opened<Page>>,
    until: WaitUntil,
): Promise<StartMeasure> {
    return withStartedApp(userDataDir, open, until, async ({ app, page }, windowReadyMs) => ({
        memory: await settledMemory(app, page, until),
        windowReadyMs,
    }));
}

/** The share of the heap ceiling past which the report says who holds the heap. */
const RETAINERS_ABOVE = 0.9;

/** How to take one more start of the app: where it keeps its log, how to open it, how to wait. */
export type RetainersStart<Page> = {
    open: () => Promise<Opened<Page>>;
    until: WaitUntil;
    userDataDir: string;
};

/**
 * Past 90 % of the heap ceiling, one more start, taken to rest like the measured ones, and a
 * snapshot of its heap: the report then says who holds it, and the next ceiling that breaks is
 * not a search from nothing. Well under the ceiling, or with none, nothing is opened.
 */
export async function reportRetainers<Page extends PointedPage<Page> & SnapshotPage<Page>>(
    heap: { ceilingMb: number | undefined; usedMb: number },
    start: RetainersStart<Page>,
    report: (text: string) => Promise<void>,
): Promise<void> {
    if (heap.ceilingMb === undefined || heap.usedMb <= heap.ceilingMb * RETAINERS_ABOVE) {
        return;
    }

    await withStartedApp(start.userDataDir, start.open, start.until, async ({ app, page }) => {
        await settledMemory(app, page, start.until);
        await report(describeRetainers(await heapRetainers(page)));
    });
}

/** Starts measured: the median of them is what a budget reads, so one slow start is not a failure. */
const STARTS = 3;

/**
 * What the budget reads. The first start lays the origin out (`git init`), which is not what a
 * person waits on every day, so it is run and left out. Then three starts: the time is the median
 * of them and the memory is that of the last one.
 */
export async function measureStarts<Page extends PointedPage<Page>>(
    userDataDir: string,
    open: () => Promise<Opened<Page>>,
    until: WaitUntil,
): Promise<Omit<MemorySample, 'byType' | 'documents' | 'listeners'> & { windowReadyMs: number }> {
    await measureStart(userDataDir, open, until);

    const starts: StartMeasure[] = [];

    for (let round = 0; round < STARTS; round += 1) {
        starts.push(await measureStart(userDataDir, open, until));
    }

    const times = starts.map((one) => one.windowReadyMs).sort((a, b) => a - b);
    const { domNodes, heapUsedMb, mainHeapUsedMb, workingSetMb } =
        starts[STARTS - 1]?.memory ?? EMPTY;

    return {
        domNodes,
        heapUsedMb,
        mainHeapUsedMb,
        windowReadyMs: times[STARTS >> 1] ?? 0,
        workingSetMb,
    };
}

const EMPTY = { domNodes: 0, heapUsedMb: 0, mainHeapUsedMb: 0, workingSetMb: 0 };
