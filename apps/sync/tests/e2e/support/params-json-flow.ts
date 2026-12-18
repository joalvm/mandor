import { expect, type ElectronApplication, type Page } from '@playwright/test';

import { editorLines } from '../../../../../packages/ui/tests/support/editor-lines.js';
import { openSection } from '../../../../../packages/ui/tests/support/open-section.js';

/** The text of the JSON view, the one in front while a table of pairs is open as JSON. */
export function jsonLines(page: Page) {
    return editorLines(page.locator('[data-part="key-value-json"]'), 'code-editor').filter({
        visible: true,
    });
}

/**
 * A text pasted over the one the view holds, as a person brings a JSON from elsewhere. Typed key by
 * key the editor would close the brackets it opens and indent every line again.
 */
export async function writeJson(app: ElectronApplication, page: Page, text: string): Promise<void> {
    await app.evaluate(({ clipboard }, pasted) => clipboard.writeText(pasted), text);
    await jsonLines(page).click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('ControlOrMeta+v');
}

/** The section of the request in front, with its table of pairs turned into the JSON view. */
export async function openAsJson(page: Page, section: string): Promise<void> {
    await openSection(page, section);
    await page
        .getByRole('tabpanel', { name: section })
        .getByRole('button', { name: 'View as JSON' })
        .click();
    await expect(jsonLines(page)).toBeVisible();
}
