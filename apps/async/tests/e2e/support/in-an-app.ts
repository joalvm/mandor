import { rm } from 'node:fs/promises';

import type { ElectronApplication, Page } from '@playwright/test';

import { expectFirstRun } from './first-run.js';
import { launch, makeSandbox } from './launch-app.js';

/** The server a run talks to: it is closed with the app, whatever happens. */
export type Closable = { close(): Promise<void> };

/**
 * Runs the body against a fresh app, and leaves nothing of it behind whatever happens. The body
 * takes the window, where the app keeps its connections and, when it needs to reach the machine
 * (the clipboard), the app itself.
 */
export async function inAnApp(
    server: Closable,
    body: (page: Page, repoRoot: string, app: ElectronApplication) => Promise<void>,
): Promise<void> {
    const sandbox = await makeSandbox();
    let running: ElectronApplication | undefined;

    try {
        const launched = await launch(sandbox.userDataDir, sandbox.defaultRepoRoot);

        running = launched.app;
        await expectFirstRun(launched.page);
        await body(launched.page, sandbox.repoRoot, launched.app);
    } finally {
        if (running !== undefined) {
            await running.close();
        }

        await server.close();
        await rm(sandbox.root, { force: true, maxRetries: 10, recursive: true });
    }
}
