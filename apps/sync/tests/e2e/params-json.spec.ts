import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, test, type ElectronApplication, type Page } from '@playwright/test';

import { editorLines } from '../../../../packages/ui/tests/support/editor-lines.js';
import { openSection } from '../../../../packages/ui/tests/support/open-section.js';
import { startLocalHttpServer, type LocalHttpServer } from './support/local-http-server.js';
import { aim, createEnvironment, createRequest, launchSync } from './support/send-flow.js';

test.describe.configure({ mode: 'serial' });

let root = '';
let app: ElectronApplication;
let page: Page;
let server: LocalHttpServer;

test.beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'mandor-sync-params-json-'));
    server = await startLocalHttpServer();
    await mkdir(join(root, 'origins'), { recursive: true });
    app = await launchSync(root);
    page = await app.firstWindow();

    await expect(page.getByRole('button', { name: 'Personal', exact: true })).toBeVisible();
    await createEnvironment(page, server.origin, { limit: '10' });
    await createRequest(page);
});

test.afterAll(async () => {
    await app.close();
    await server.close();
    await rm(root, { force: true, maxRetries: 10, recursive: true });
});

/** The text of the JSON view, the one on front while a table of pairs is open as JSON. */
function jsonLines() {
    return editorLines(page.locator('[data-part="key-value-json"]'), 'code-editor').filter({
        visible: true,
    });
}

/**
 * A text pasted over the one the view holds, as a person brings a JSON from elsewhere. Typed key by
 * key the editor would close the brackets it opens and indent every line again.
 */
async function writeJson(text: string): Promise<void> {
    await app.evaluate(({ clipboard }, pasted) => clipboard.writeText(pasted), text);
    await jsonLines().click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+v');
}

/** The line of the bar, which is the url and the pairs that go out as they travel. */
function bar() {
    return page.getByRole('textbox', { name: 'URL' });
}

/** What the server was asked, one pair after another and as it decoded them. */
function receivedPairs(at: number): string[][] {
    const asked = server.echoes[at]?.url ?? '';

    return [...new URL(asked, server.origin).searchParams].map((pair) => [...pair]);
}

async function send(): Promise<number> {
    const before = server.echoes.length;

    await page.getByRole('button', { name: 'Send' }).click();
    await expect.poll(() => server.echoes.length).toBe(before + 1);

    return before;
}

async function openAsJson(section: string): Promise<void> {
    await openSection(page, section);
    await page
        .getByRole('tabpanel', { name: section })
        .getByRole('button', { name: 'View as JSON' })
        .click();
    await expect(jsonLines()).toBeVisible();
}

const EXAMPLE = `{
    // Página actual
    "page": 1,
    "limit": "{{limit}}",
    "status": "active",
    // Los cerrados
    // "status": "closed",
    "tag": ["a", "b"],
    "filter": {
        "date": {
            "from": "2026-01-01",
            // "to": ""
        }
    },
    "item": [
        {
            "id": 1
        },
        {
            "id": 2
        }
    ],
    "zip": "0123",
    // "sort": "-date"
}`;

test('the JSON of the params writes the bar, and what goes out is the rows that are on, in order', async () => {
    await aim(page, 'GET', '/echo');
    await openAsJson('Params');
    await writeJson(EXAMPLE);

    await expect(bar()).toHaveText(
        '{{baseUrl}}/echo?page=1&limit={{limit}}&status=active&tag=a&tag=b' +
            '&filter[date][from]=2026-01-01&item[0][id]=1&item[1][id]=2&zip=0123',
    );

    const at = await send();

    expect(receivedPairs(at)).toEqual([
        ['page', '1'],
        ['limit', '10'],
        ['status', 'active'],
        ['tag', 'a'],
        ['tag', 'b'],
        ['filter[date][from]', '2026-01-01'],
        ['item[0][id]', '1'],
        ['item[1][id]', '2'],
        ['zip', '0123'],
    ]);
});

test('a text left half written keeps the last rows that could be read, through a change of section', async () => {
    const unread = page
        .getByRole('tab', { name: /^Params/u })
        .getByRole('img', { name: 'Unfinished JSON: the last valid params are used' });
    const footer = page.getByText('The JSON is incomplete. The last version that could be read');

    await writeJson('{"page": 1}');
    await expect(footer).toHaveCount(0);
    await writeJson('{"page": 1, "limit": 5');

    await expect(footer).toBeVisible();
    await expect(bar()).toHaveText('{{baseUrl}}/echo?page=1');

    const at = await send();

    expect(receivedPairs(at)).toEqual([['page', '1']]);

    await openSection(page, 'Headers');
    await expect(unread).toBeVisible();
    await openSection(page, 'Params');
    await expect(jsonLines()).toContainText(/"limit":\s*5/u);
    await expect(footer).toBeVisible();

    await jsonLines().click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.keyboard.insertText('}');

    await expect(footer).toHaveCount(0);
    await expect(unread).toHaveCount(0);
    await expect(bar()).toHaveText('{{baseUrl}}/echo?page=1&limit=5');
});

test('a row turned off with the comment key stays in the text when the bar is edited', async () => {
    await page.getByRole('button', { name: 'Format', exact: true }).click();
    await jsonLines().locator('.view-line', { hasText: '"limit"' }).click();
    await page.keyboard.press('ControlOrMeta+/');

    await expect(jsonLines()).toContainText(/\/\/\s*"limit":\s*5/u);
    await expect(bar()).toHaveText('{{baseUrl}}/echo?page=1');

    await bar().click();
    await page.keyboard.press('End');
    await page.keyboard.insertText('&sort=-date');

    await expect(bar()).toHaveText('{{baseUrl}}/echo?page=1&sort=-date');
    await expect(jsonLines()).toContainText(/\/\/\s*"limit":\s*5/u);
    await expect(jsonLines()).toContainText(/"sort":\s*"-date"/u);
});

test('the fields of an urlencoded body are written as an object, with its list and its nesting', async () => {
    await aim(page, 'POST', '/echo');
    await openSection(page, 'Body');
    await page.getByRole('button', { name: 'Urlencoded' }).click();
    await openAsJson('Body');
    await writeJson('{"q": "x y", "n": [1, 2], "f": {"a": 1}}');

    const rows = page.getByRole('tabpanel', { name: 'Body' });

    await rows.getByRole('button', { name: 'View as table' }).click();
    await expect(rows.getByRole('textbox', { exact: true, name: 'Key' })).toHaveCount(5);

    const at = await send();

    expect(
        [...new URLSearchParams(server.echoes[at]?.body ?? '')].map((pair) => [...pair]),
    ).toEqual([
        ['q', 'x y'],
        ['n', '1'],
        ['n', '2'],
        ['f[a]', '1'],
    ]);
});

test('the three ways to write an object give each its own url', async () => {
    await aim(page, 'POST', '/echo');
    await openSection(page, 'Params');
    await writeJson('{"a": {"b": 1}}');

    const styles = [
        { named: /^Brackets/u, pairs: [['a[b]', '1']], url: '{{baseUrl}}/echo?a[b]=1' },
        { named: /^Dots/u, pairs: [['a.b', '1']], url: '{{baseUrl}}/echo?a.b=1' },
        { named: /^JSON/u, pairs: [['a', '{"b":1}']], url: '{{baseUrl}}/echo?a={"b":1}' },
    ];

    for (const style of styles) {
        await page.getByRole('button', { name: 'Nested objects' }).click();
        await page.getByRole('menuitemradio', { name: style.named }).click();
        await expect(bar()).toHaveText(style.url);

        expect(receivedPairs(await send())).toEqual(style.pairs);
    }
});
