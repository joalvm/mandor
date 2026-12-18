import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test';

import { openSection } from '../../../../packages/ui/tests/support/open-section.js';
import { itemFile, itemText, localRepo, PERSONAL } from './support/disk-names.js';
import { launch, makeSandbox, type Sandbox } from './support/launch-app.js';
import { startLocalHttpServer, type LocalHttpServer } from './support/local-http-server.js';
import { jsonLines, openAsJson, writeJson } from './support/params-json-flow.js';
import {
    aim,
    createCollection,
    createEnvironment,
    nameNewRequest,
    responseOf,
    saveRequest,
} from './support/send-flow.js';
import { writeNewRow } from './support/variable-row.js';

/**
 * The whole way of the params, from the keys to the disk and out of the app: the same content
 * written as JSON in one request and as rows in another leaves the app as the same thing, whichever
 * door it takes, and the view each one was left in is the one that comes back.
 */
test.describe.configure({ mode: 'serial' });

/** The two requests, one in each collection: names that no other word of a document repeats. */
const BY_JSON = 'porjson';
const BY_ROWS = 'portabla';
const ALFA = 'alfa';
const BETA = 'beta';

/** What each of them says, in the rows a table holds: the fourth is off. */
const ROWS: readonly (readonly [string, string])[] = [
    ['page', '1'],
    ['limit', '10'],
    ['status', 'active'],
    ['status', 'closed'],
    ['tag', 'uno-1'],
    ['tag', 'uno-2'],
];
const OFF = 3;

/** What an example keeps of them: the params that were sent, which the request of the example pins. */
const SENT = ROWS.filter((_, at) => at !== OFF);

const PARAMS = `{
    "page": 1,
    "limit": 10,
    "status": "active",
    // "status": "closed",
    "tag": ["uno-1", "uno-2"]
}`;

let sandbox: Sandbox;
let exportsDir = '';
let server: LocalHttpServer;
let app: ElectronApplication;
let page: Page;

function open() {
    return launch(sandbox.userDataDir, sandbox.defaultRepoRoot, { MANDOR_SAVE_DIR: exportsDir });
}

test.beforeAll(async () => {
    sandbox = await makeSandbox();
    exportsDir = join(sandbox.root, 'exports');
    server = await startLocalHttpServer();
    await mkdir(sandbox.defaultRepoRoot, { recursive: true });
    await mkdir(exportsDir, { recursive: true });
    ({ app, page } = await open());

    await expect(page.getByRole('button', { name: 'Personal', exact: true })).toBeVisible();
    await createEnvironment(page, server.origin);
});

test.afterAll(async () => {
    await app.close();
    await server.close();
    await rm(sandbox.root, { force: true, maxRetries: 10, recursive: true });
});

/** The panel of the tab in front: a request or an example, whichever the tab is. */
function inFront(): Locator {
    return page.locator('[data-part="request-panel"]:visible, [data-part="example-panel"]:visible');
}

async function openParams(): Promise<Locator> {
    await openSection(inFront(), 'Params');

    return page.getByRole('tabpanel', { name: 'Params' });
}

async function selectTab(name: string): Promise<void> {
    await page.getByRole('tab', { name }).first().click();
}

/** A request made the way the user makes it: in a collection of its own, aimed at the echo. */
async function newRequestIn(collection: string, name: string): Promise<void> {
    await createCollection(page, collection);
    await page
        .getByRole('treeitem', { name: collection })
        .getByRole('button', { name: 'Row options' })
        .click();
    await page.getByRole('menuitem', { name: 'New request' }).click();
    await nameNewRequest(page, name);
    await aim(page, 'GET', '/echo');
}

async function typeRows(): Promise<void> {
    const params = await openParams();

    for (const [key, value] of ROWS) {
        await writeNewRow(params, key, value);
    }

    await params.getByRole('checkbox', { name: 'Send this entry' }).nth(OFF).uncheck();
}

/** The file of a request on disk, once it says what it was given. */
function fileOf(collection: string, name: string): Promise<string> {
    return itemText(localRepo(sandbox.root), PERSONAL, [collection, name]);
}

/** What two requests may differ in and still be the same content: who they are. */
function withoutIdentity(text: string): string {
    return text
        .split('\n')
        .filter((line) => !line.startsWith('id:') && !line.startsWith('name:'))
        .join('\n');
}

/** A text that speaks of one of the two requests, said as if it were of either. */
function anonymous(text: string, collection: string, name: string): string {
    return text.replaceAll(collection, 'COLLECTION').replaceAll(name, 'REQUEST');
}

test('the same params written as JSON in one request and as rows in another are saved as one file', async () => {
    await newRequestIn(ALFA, BY_JSON);
    await openAsJson(page, 'Params');
    await writeJson(app, page, PARAMS);
    await saveRequest(page);

    await newRequestIn(BETA, BY_ROWS);
    await typeRows();
    await saveRequest(page);

    await expect.poll(() => fileOf(ALFA, BY_JSON)).toContain('uno-2');
    await expect.poll(() => fileOf(BETA, BY_ROWS)).toContain('uno-2');

    expect(withoutIdentity(await fileOf(BETA, BY_ROWS))).toBe(
        withoutIdentity(await fileOf(ALFA, BY_JSON)),
    );
});

function clipboardText(): Promise<string> {
    return app.evaluate(({ clipboard }) => clipboard.readText());
}

/** The code of the request in front as the dialog copies it, curl, which is its first language. */
async function curlOf(name: string): Promise<string> {
    await selectTab(name);
    await app.evaluate(({ clipboard }) => {
        clipboard.clear();
    });
    await page.getByRole('button', { name: 'Code' }).click();

    const dialog = page.getByRole('dialog', { name: 'Request as code' });

    await dialog.getByRole('button', { name: 'Copy' }).click();
    await expect.poll(clipboardText).not.toBe('');

    const copied = await clipboardText();

    await dialog.getByRole('button', { exact: true, name: 'Close' }).click();
    await expect(dialog).toHaveCount(0);

    return copied;
}

test('the curl copied from the two requests is the same, with the rows that are on and in order', async () => {
    const byRows = await curlOf(BY_ROWS);

    expect(byRows).toContain('status=active&tag=uno-1&tag=uno-2');
    expect(byRows).not.toContain('closed');
    expect(await curlOf(BY_JSON)).toBe(byRows);
});

/** Exports a collection in a format and reads the file it left in the folder the run owns. */
async function exportedAs(collection: string, format: RegExp, file: string): Promise<string> {
    await page
        .getByRole('treeitem', { level: 1, name: collection })
        .getByRole('button', { name: 'Row options' })
        .click();
    await page.getByRole('menuitem', { name: 'Export…' }).click();
    await expect(
        page.locator('[data-part="choice-tree"]').getByRole('treeitem').first(),
    ).toHaveText(collection);
    await page.locator('[data-part="export-format"]').click();
    await page.locator('[role^="menuitem"]').filter({ hasText: format }).click();
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect.poll(() => readdir(exportsDir)).toContain(file);

    return readFile(join(exportsDir, file), 'utf8');
}

/** The items of a collection of Postman, without the ids the file gives each of them. */
function postmanItems(text: string): string {
    const document: unknown = JSON.parse(text);
    const items =
        typeof document === 'object' && document !== null && 'item' in document
            ? document.item
            : null;

    return JSON.stringify(items, (key, value: unknown) => (key === 'id' ? undefined : value));
}

test('the two requests leave as the same OpenAPI document and the same Postman collection', async () => {
    const [alfa, beta] = [
        await exportedAs(ALFA, /^OpenAPI$/u, `${ALFA}.yaml`),
        await exportedAs(BETA, /^OpenAPI$/u, `${BETA}.yaml`),
    ];

    expect(alfa).toContain('uno-1');
    expect(anonymous(beta, BETA, BY_ROWS)).toBe(anonymous(alfa, ALFA, BY_JSON));

    const postman = [
        await exportedAs(ALFA, /^Postman$/u, `${ALFA}.postman_collection.json`),
        await exportedAs(BETA, /^Postman$/u, `${BETA}.postman_collection.json`),
    ];

    expect(postmanItems(postman[0] ?? '')).toContain('uno-2');
    expect(anonymous(postmanItems(postman[1] ?? ''), BETA, BY_ROWS)).toBe(
        anonymous(postmanItems(postman[0] ?? ''), ALFA, BY_JSON),
    );
});

/** The tab of the response kept as an example of the request in front, and the params it shows. */
async function exampleParams(name: string): Promise<void> {
    await selectTab(name);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(responseOf(page).locator('[data-part="response-status"]')).toHaveText('200');
    await page.getByRole('button', { name: 'Save response as example' }).click();
    await expect(page.getByRole('tab', { name: /200/u }).first()).toBeVisible();

    const params = await openParams();

    await expect(params.getByRole('textbox', { exact: true, name: 'Key' })).toHaveText([
        ...SENT.map(([key]) => key),
        '',
    ]);
    await expect(params.getByRole('textbox', { exact: true, name: 'Value' })).toHaveText([
        ...SENT.map(([, value]) => value),
        '',
    ]);
    await expect(params.getByRole('checkbox', { name: 'Send this entry' })).toHaveCount(
        SENT.length,
    );
    await expect(
        params.getByRole('checkbox', { name: 'Send this entry', checked: false }),
    ).toHaveCount(0);
}

test('a response kept as an example opens with the same params in both requests', async () => {
    await exampleParams(BY_JSON);
    await exampleParams(BY_ROWS);
});

/** Changes the file of the request the way a pull would: behind the back of the app. */
async function rewriteOnDisk(from: string, to: string): Promise<void> {
    const file = await itemFile(localRepo(sandbox.root), PERSONAL, [ALFA, BY_JSON]);

    await expect.poll(async () => (await readFile(file, 'utf8')).includes(from)).toBe(true);
    await writeFile(file, (await readFile(file, 'utf8')).replaceAll(from, to), 'utf8');
}

test('a change of the file made outside the app reaches the text of the open JSON view', async () => {
    await selectTab(BY_JSON);
    await openParams();
    await expect(jsonLines(page)).toContainText('uno-2');
    await rewriteOnDisk('uno-2', 'externo');

    await expect(jsonLines(page)).toContainText('externo');
    await expect(jsonLines(page)).not.toContainText('uno-2');
});

test('closing the app and opening it again brings back the view each request was left in, and its rows', async () => {
    await app.close();
    ({ app, page } = await open());

    await expect(page.getByRole('button', { name: 'Personal', exact: true })).toBeVisible();
    await selectTab(BY_JSON);
    await openParams();
    await expect(jsonLines(page)).toContainText('"tag"');
    await expect(jsonLines(page)).toContainText('externo');

    await selectTab(BY_ROWS);

    const params = await openParams();

    await expect(params.getByRole('textbox', { exact: true, name: 'Key' })).toHaveText([
        ...ROWS.map(([key]) => key),
        '',
    ]);
    await expect(page.locator('[data-part="key-value-json"]')).toHaveCount(0);
});
