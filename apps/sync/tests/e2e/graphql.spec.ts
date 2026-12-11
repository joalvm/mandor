import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test';

import { editorLines } from '../../../../packages/ui/tests/support/editor-lines.js';
import { itemText, localRepo, PERSONAL } from './support/disk-names.js';
import { startLocalHttpServer, type LocalHttpServer } from './support/local-http-server.js';
import {
    aim,
    createEnvironment,
    createRequest,
    launchSync,
    responseOf,
    saveRequest,
} from './support/send-flow.js';
import { openSection } from '../../../../packages/ui/tests/support/open-section.js';

test.describe.configure({ mode: 'serial' });

let root = '';
let app: ElectronApplication;
let page: Page;
let server: LocalHttpServer;

test.beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'mandor-sync-graphql-'));
    server = await startLocalHttpServer();
    await mkdir(join(root, 'origins'), { recursive: true });
    app = await launchSync(root);
    page = await app.firstWindow();

    await expect(page.getByRole('button', { name: 'Personal', exact: true })).toBeVisible();
});

test.afterAll(async () => {
    await app.close().catch(() => undefined);
    await server.close();
    await rm(root, { force: true, maxRetries: 10, recursive: true });
});

/** What the server was asked for its schema: the questions that name `__schema`. */
function introspections(): number {
    return server.graphqlQueries.filter((query) => query.includes('__schema')).length;
}

/** Replaces what the editor of the query holds; what the editor closed on its own after it goes. */
async function writeQuery(text: string): Promise<void> {
    await editorLines(page, 'graphql-editor').first().click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    await page.keyboard.insertText(text);
    await page.keyboard.press('ControlOrMeta+Shift+End');
    await page.keyboard.press('Delete');
}

/** The query is on disk once the request is saved: closing before then loses it. */
async function expectQueryOnDisk(): Promise<void> {
    await page.getByRole('tab', { name: 'crear pedido' }).click();
    await saveRequest(page);

    await expect
        .poll(() => itemText(localRepo(root), PERSONAL, ['pedidos', 'crear pedido']), {
            timeout: 15_000,
        })
        .toContain('user(id: "2")');
    // The history goes back in front: the window opens again with the tab it closed with.
    await page.getByRole('tab', { name: 'History' }).click();
}

/** Types in the documentation's search and opens the result named so. */
async function openFromSearch(docs: Locator, text: string, result: string): Promise<void> {
    await docs.getByRole('searchbox', { name: 'Search the schema' }).click();
    await page.keyboard.type(text);
    await docs.getByRole('option', { name: result, exact: true }).click();
}

async function openBody(): Promise<void> {
    await openSection(page, 'Body');
}

test('the schema fetched by hand is offered as suggestions while the query is written', async () => {
    await createEnvironment(page, server.origin);
    await createRequest(page);
    await openBody();
    await page.getByRole('combobox', { name: 'Body type' }).click();
    await page.getByRole('option', { name: 'GraphQL' }).click();
    await aim(page, 'POST', '/graphql');

    await expect(page.getByText('Explore the schema')).toBeVisible();
    expect(introspections()).toBe(0);

    await page.getByRole('button', { name: 'Fetch schema' }).click();

    await expect(page.getByText(/^Schema from/)).toBeVisible();
    expect(introspections()).toBe(1);

    await writeQuery('{ us');
    await page.keyboard.press('ControlOrMeta+Space');

    await expect(page.locator('.suggest-widget')).toContainText('user');
    await page.keyboard.press('Escape');
});

/**
 * The documentation waits left of the editor, open since there was no schema, and finds a field
 * from the root, as GraphiQL does: the field's page sits right under the root, and each step of the
 * path goes back to its page. Folded, it leaves its rail at the edge.
 */
test('the documentation of the fetched schema opens beside the query and is walked by search and path', async () => {
    const rail = page.getByRole('button', { name: 'Documentation', exact: true });
    const docs = page.getByRole('region', { name: 'Documentation' });
    const trail = docs.getByRole('list', { name: 'Documentation path' });
    const here = trail.getByRole('listitem').last();

    await expect(docs.getByRole('region', { name: 'Root types' })).toContainText(/query:\s*Query/);

    await openFromSearch(docs, 'user', 'Query.user');

    await expect(here).toHaveText('user');
    await expect(docs.getByRole('region', { name: 'Arguments' })).toContainText(/id:\s*ID!/);

    await docs.getByRole('region', { name: 'Type' }).getByRole('button', { name: 'User' }).click();

    await expect(here).toHaveText('User');
    await expect(docs.getByRole('region', { name: 'Fields' })).toContainText(/name:\s*String/);

    await trail.getByRole('button', { name: 'user', exact: true }).click();

    await expect(here).toHaveText('user');

    await trail.getByRole('button', { name: 'Root', exact: true }).click();

    await expect(trail).toHaveCount(0);
    await expect(docs.getByRole('region', { name: 'All schema types' })).toContainText('User');

    await docs.getByRole('button', { name: 'Hide documentation' }).click();

    await expect(docs).toHaveCount(0);
    await expect(rail).toBeVisible();
});

/** As in GraphiQL: the operation the caret was last in runs, not the first of the document. */
test('a document with two operations sends the one the caret was in, with its variables', async () => {
    await writeQuery(
        'query Other { user(id: "9") { id } } query GetUser($id: ID!) { user(id: $id) { name } }',
    );
    await page
        .locator('[data-part="graphql-editor"]')
        .getByRole('button', { name: 'Variables', exact: true })
        .click();
    await editorLines(page, 'graphql-editor').last().click();
    await page.keyboard.insertText('{"id": "1"}');
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(responseOf(page).locator('[data-part="response-status"]')).toHaveText('200');
    await expect(responseOf(page).locator('[data-part="response-body"]')).toContainText('user 1');
});

test('an answer of 200 that carries an error is marked as one, in the answer and in the history', async () => {
    await writeQuery('{ user(id: "2") { name } }');
    await page.getByRole('button', { name: 'Send' }).click();

    await expect(responseOf(page).getByText('GraphQL errors: 1')).toBeVisible();

    await page.keyboard.press('ControlOrMeta+Shift+P');
    await page.getByRole('textbox', { name: 'Search commands' }).fill('history');
    await page.getByRole('option', { name: /Open history/ }).click();

    await expect(page.locator('[data-part="history-outcome"][data-fault="true"]')).toHaveCount(1);
});

test('the schema is still there after the app is closed and opened again, with no new question', async () => {
    const before = server.graphqlQueries.length;

    await expectQueryOnDisk();
    await app.close();
    app = await launchSync(root);
    page = await app.firstWindow();
    await expect(page.getByRole('button', { name: 'Personal', exact: true })).toBeVisible();

    await expect(page.getByRole('heading', { name: 'History', level: 1 })).toBeVisible();
    await page.getByRole('tab', { name: 'crear pedido' }).click();
    await openBody();
    // A schema is kept, so the documentation starts folded to its rail.
    await page.getByRole('button', { name: 'Documentation', exact: true }).click();

    await expect(page.getByText(/^Schema from/)).toBeVisible();
    expect(introspections()).toBe(1);
    expect(server.graphqlQueries).toHaveLength(before);
});
