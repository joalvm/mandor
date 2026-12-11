import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import type { ElectronApplication, Page } from '@playwright/test';

import { editorLines } from '../../../../../packages/ui/tests/support/editor-lines.js';
import { itemFile, localRepo, PERSONAL } from './disk-names.js';
import type { LocalHttpServer } from './local-http-server.js';

/** What a schema file of the run holds: one query and the type it answers. */
export const ORDERS_SCHEMA =
    'type Query { order(id: ID!): Order }\ntype Order { id: ID! total: Float }\n';

/**
 * A request as a release before the GraphQL kind kept it: one of HTTP with a GraphQL body, a
 * comment over each part and a setting the new kind keeps as it is.
 */
const OLD_REQUEST = [
    '# la del heroe',
    'kind: request',
    'name: heroe viejo',
    'method: POST',
    'url: "{{baseUrl}}/graphql"',
    '# lo que pide',
    'body:',
    '  type: graphql',
    '  query: \'{ user(id: "1") { name } }\'',
    '  variables: ""',
    'retries: 3',
    '',
].join('\n');

/** How many of the questions the server was asked name the schema: the introspections. */
export function introspections(server: LocalHttpServer): number {
    return server.graphqlQueries.filter((query) => query.includes('__schema')).length;
}

/** Replaces what the editor of the query holds; what the editor closed on its own after it goes. */
export async function writeQuery(page: Page, text: string): Promise<void> {
    await editorLines(page, 'graphql-editor').first().click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    await page.keyboard.insertText(text);
    await page.keyboard.press('ControlOrMeta+Shift+End');
    await page.keyboard.press('Delete');
}

/**
 * The open dialog of the system answers with this file, as if the person had picked it: a native
 * dialog cannot be driven from the page, and the path it hands main is the whole of its job.
 */
export async function pickFile(app: ElectronApplication, file: string): Promise<void> {
    await app.evaluate(({ dialog }, picked) => {
        dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [picked] });
    }, file);
}

/**
 * Lays the old request beside the one the app saved, from outside it: the way a pull brings a
 * file in. The app must be closed, so that the next one to open reads it from the disk.
 */
export async function writeOldRequest(root: string): Promise<string> {
    const saved = await itemFile(localRepo(root), PERSONAL, ['pedidos', 'crear pedido']);
    const old = join(dirname(saved), 'heroe-viejo.yaml');

    await writeFile(old, OLD_REQUEST, 'utf8');

    return old;
}
