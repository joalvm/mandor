import { expect, test, type ElectronApplication, type Page } from '@playwright/test';

import { startEchoServer } from '../../../../packages/transport-async/tests/support/echo-server.js';
import { startSocketIoServer } from '../../../../packages/transport-async/tests/support/socketio-server.js';
import {
    closeSettings,
    effectiveUrl,
    jsonLines,
    openParams,
    settingsOf,
    viewAsJson,
    writeJson,
} from './support/connection-params.js';
import { chooseSocketIo } from './support/connection-transport.js';
import { chooseEnvironment, createEnvironment } from './support/environment.js';
import { createConnection } from './support/first-run.js';
import { inAnApp } from './support/in-an-app.js';

const CONNECTION = 'Gateway';
const MARK = 'Unfinished JSON: the last valid params are used';
const FOOTER = 'The JSON is incomplete. The last version that could be read';

/** An object, a list and a variable: what a handshake asks for, written the way a person would. */
const JSON_PARAMS = `{
    "room": 1,
    "tag": ["a", "b"],
    "who": "{{who}}"
}`;

/** What that text sends, in the order it is written: a list is one pair after another. */
const QUERY = 'room=1&tag=a&tag=b&who=ana';

/** Gives the connection in front the environment that says who is asking. */
async function giveWhoAnEnvironment(page: Page): Promise<void> {
    await createEnvironment(page, 'who', 'ana');
    await chooseEnvironment(page);
}

async function connect(page: Page): Promise<void> {
    await page.getByRole('button', { exact: true, name: 'Connect' }).click();
    await expect(page.getByRole('button', { exact: true, name: 'Disconnect' })).toBeVisible();
}

test('the params written as JSON reach a WebSocket server as the query of its handshake, in order', async () => {
    const echo = await startEchoServer();

    await inAnApp(echo, async (page, repoRoot, app) => {
        await createConnection(page, CONNECTION, echo.url, repoRoot);
        await giveWhoAnEnvironment(page);
        await openParams(page, CONNECTION);
        await viewAsJson(page);
        await writeJson(app, page, JSON_PARAMS);

        await expect(effectiveUrl(page)).toHaveText(`${echo.url}/?${QUERY}`);

        await closeSettings(page);
        await connect(page);

        await expect.poll(() => echo.lastUrl()).toBe(`/?${QUERY}`);
    });
});

test('the params written as JSON reach a Socket.IO server in the handshake, once and in order', async () => {
    const server = await startSocketIoServer();

    await inAnApp(server, async (page, repoRoot, app) => {
        await createConnection(
            page,
            CONNECTION,
            `ws://127.0.0.1:${new URL(server.url).port}`,
            repoRoot,
        );
        await chooseSocketIo(page);
        await giveWhoAnEnvironment(page);
        await openParams(page, CONNECTION);
        await viewAsJson(page);
        await writeJson(app, page, JSON_PARAMS);

        await expect(effectiveUrl(page)).toHaveText(`${server.url}/?${QUERY}`);

        await closeSettings(page);
        await connect(page);

        expect(server.requests().length).toBeGreaterThan(0);

        for (const request of server.requests()) {
            const { searchParams } = new URL(request, server.url);

            expect(request).toContain(`/socket.io/?${QUERY}&`);
            expect(searchParams.getAll('room')).toEqual(['1']);
            expect(searchParams.getAll('tag')).toEqual(['a', 'b']);
            expect(searchParams.getAll('who')).toEqual(['ana']);
        }
    });
});

/** The line that says the text cannot be read, and the dot the Params entry keeps for it. */
function halfWrittenMarks(page: Page) {
    return {
        footer: settingsOf(page).getByText(FOOTER),
        unread: settingsOf(page)
            .getByRole('option', { exact: true, name: 'Params' })
            .getByRole('img', { name: MARK }),
    };
}

/** Writes a text with a word missing, then goes to another section and closes the dialog. */
async function leaveHalfWritten(app: ElectronApplication, page: Page, url: string): Promise<void> {
    const { footer, unread } = halfWrittenMarks(page);

    await writeJson(app, page, '{"room": 1, "tag": ');
    await expect(footer).toBeVisible();
    await expect(effectiveUrl(page)).toHaveText(url);
    await settingsOf(page).getByRole('option', { exact: true, name: 'Headers' }).click();
    await expect(unread).toBeVisible();
    await closeSettings(page);
}

test('a text left half written survives leaving the section and closing the dialog, while the tab stays open', async () => {
    const echo = await startEchoServer();

    await inAnApp(echo, async (page, repoRoot, app) => {
        const { footer, unread } = halfWrittenMarks(page);

        await createConnection(page, CONNECTION, echo.url, repoRoot);
        await openParams(page, CONNECTION);
        await viewAsJson(page);
        await leaveHalfWritten(app, page, echo.url);
        await openParams(page, CONNECTION);

        await expect(jsonLines(page)).toContainText(/"tag":/u);
        await expect(footer).toBeVisible();
        await expect(unread).toBeVisible();

        await jsonLines(page).click();
        await page.keyboard.press('ControlOrMeta+End');
        await page.keyboard.insertText('2}');

        await expect(footer).toHaveCount(0);
        await expect(unread).toHaveCount(0);
        await expect(effectiveUrl(page)).toHaveText(`${echo.url}/?room=1&tag=2`);
    });
});

test('the notice that a change waits for the next connect stays, and the JSON adds no second scrollbar', async () => {
    const echo = await startEchoServer();

    await inAnApp(echo, async (page, repoRoot) => {
        await createConnection(page, CONNECTION, echo.url, repoRoot);
        await connect(page);
        await openParams(page, CONNECTION);
        await viewAsJson(page);

        await expect(
            settingsOf(page).locator('[data-part="applies-on-next-connect"]'),
        ).toBeVisible();

        const scrollers = await settingsOf(page).evaluate(
            (dialog) =>
                [...dialog.querySelectorAll('*')].filter(
                    (element) =>
                        ['auto', 'scroll'].includes(getComputedStyle(element).overflowY) &&
                        element.scrollHeight > element.clientHeight + 1,
                ).length,
        );

        expect(scrollers).toBeLessThanOrEqual(1);
    });
});
