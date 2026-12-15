import type { Locator, Page } from '@playwright/test';

import { CARET_KEYS } from './editor-keys.js';
import { editorLines } from './editor-lines.js';

/**
 * Replaces what the editor of a part holds with the text, the way a person who selects it all and
 * types over it does. The text is inserted, not typed, so the editor keeps it exactly as given;
 * what it closed on its own after the caret (a brace, a quote) goes. Of the editors the window
 * keeps mounted, the one on screen is the one written to; `inside` narrows where to look.
 */
export async function writeInEditor(
    page: Page,
    part: string,
    text: string,
    inside: Locator | Page = page,
): Promise<void> {
    await editorLines(inside, part).filter({ visible: true }).first().click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Backspace');
    await page.keyboard.insertText(text);
    await page.keyboard.press(CARET_KEYS.selectToEnd);
    await page.keyboard.press('Delete');
}
