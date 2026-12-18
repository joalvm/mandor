import { expect, type ElectronApplication, type Locator, type Page } from '@playwright/test';

import { editorLines } from '../../../../../packages/ui/tests/support/editor-lines.js';

/** The settings dialog of a connection, which is the only dialog these runs have open. */
export function settingsOf(page: Page): Locator {
    return page.getByRole('dialog');
}

/** Opens the settings of a connection from its row, which needs no tab, and goes to its Params. */
export async function openParams(page: Page, connection: string): Promise<void> {
    await page
        .getByRole('option', { name: new RegExp(connection) })
        .getByRole('button', { name: 'Connection actions' })
        .click();
    await page.getByRole('menuitem', { exact: true, name: 'Settings' }).click();
    await settingsOf(page).getByRole('option', { exact: true, name: 'Params' }).click();
}

/** The text of the JSON view, the one on front while the params are open as JSON. */
export function jsonLines(page: Page): Locator {
    return editorLines(settingsOf(page).locator('[data-part="key-value-json"]'), 'code-editor');
}

/** Turns the params of the dialog into their JSON, and waits for its text. */
export async function viewAsJson(page: Page): Promise<void> {
    await settingsOf(page).getByRole('button', { name: 'View as JSON' }).click();
    await expect(jsonLines(page)).toBeVisible();
}

/**
 * A text pasted over the one the view holds, as a person brings a JSON from elsewhere. Typed key
 * by key the editor would close the brackets it opens and indent every line again.
 */
export async function writeJson(app: ElectronApplication, page: Page, text: string): Promise<void> {
    await app.evaluate(({ clipboard }, pasted) => clipboard.writeText(pasted), text);
    await jsonLines(page).click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+v');
}

/** The url the connection dials, composed under the name of the section. */
export function effectiveUrl(page: Page): Locator {
    return settingsOf(page).locator('[data-part="effective-url"] p');
}

/** Closes the dialog, whose section name the close button takes, and waits for it to be gone. */
export async function closeSettings(page: Page): Promise<void> {
    await settingsOf(page).getByRole('button', { exact: true, name: 'Close' }).click();
    await expect(settingsOf(page)).toHaveCount(0);
}
