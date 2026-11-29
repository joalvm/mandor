import { editor, Uri } from 'monaco-editor/editor/editor.api.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { constructionOptions } from '../../../src/editor/monaco/construction-options.js';
import '../../../src/editor/monaco/monaco-setup.js';
import '../../../src/editor/monaco/schema-language.js';

/** An editor of the app, built the way the pane builds it and holding a schema half written. */
function editorOf(text: string): {
    host: HTMLElement;
    model: editor.ITextModel;
    shown: editor.IStandaloneCodeEditor;
} {
    const host = document.body.appendChild(document.createElement('div'));
    const model = editor.createModel(text, 'json', Uri.parse('inmemory://mandor/suggest-test'));
    const shown = editor.create(host, {
        ...constructionOptions({ ariaLabel: 'Schema', language: 'json', options: {} }),
        automaticLayout: false,
        model,
        wordWrap: 'off',
    });

    return { host, model, shown };
}

/** The words the list paints, one row after another. */
function rowsOf(host: HTMLElement): string[] {
    return [...host.querySelectorAll('.suggest-widget .monaco-list-row')].map(
        (row) => row.textContent,
    );
}

/** A key typed, as the keyboard types it: the list rides keys of the keyboard and no other. */
function type(shown: editor.IStandaloneCodeEditor, letter: string): void {
    shown.trigger('keyboard', 'type', { text: letter });
}

describe('the suggestions of the schema language', () => {
    afterEach(() => {
        editor.getModels().forEach((model) => {
            model.dispose();
        });
        editor.getEditors().forEach((shown) => {
            shown.getContainerDomNode().remove();
            shown.dispose();
        });
    });

    /** A keyword of the core starts with `$`, which the editor reads as a variable of the snippet and writes empty. */
    it('writes the keyword taken as it is named, once its letters narrowed the list', async () => {
        const written = '{ "type": "string",}';
        const { host, model, shown } = editorOf(written);

        // The caret before the brace that closes the object.
        shown.setPosition({ column: written.length, lineNumber: 1 });
        shown.focus();

        // A quote opens the list over every keyword.
        type(shown, '"');
        await vi.waitFor(
            () => {
                expect(rowsOf(host).join(' ')).toContain('maxLength');
            },
            { timeout: 5_000 },
        );

        // The letters of a keyword narrow the list, and the list rides them.
        type(shown, '$');
        await vi.waitFor(
            () => {
                expect(rowsOf(host).join(' ')).not.toContain('maxLength');
            },
            { timeout: 5_000 },
        );

        type(shown, 'c');
        await vi.waitFor(
            () => {
                expect(rowsOf(host)[0]).toContain('$comment');
            },
            { timeout: 5_000 },
        );

        shown.trigger('test', 'acceptSelectedSuggestion', {});

        expect(model.getValue()).toBe('{ "type": "string","$comment": ""}');
    }, 15_000);

    it('offers the keywords of the standard over the colon of a property', async () => {
        const { host, shown } = editorOf('{ "type": "object", "prop');

        shown.setPosition({ column: '{ "type": "object", "prop'.length + 1, lineNumber: 1 });
        shown.focus();

        const action = shown.getAction('editor.action.triggerSuggest');

        expect(action).not.toBeNull();

        await action?.run();

        await vi.waitFor(
            () => {
                expect(host.querySelector('.suggest-widget')).not.toBeNull();
            },
            { timeout: 5_000 },
        );

        const row = host.querySelector('.suggest-widget .monaco-list-row')?.textContent ?? '';

        expect(row.length).toBeGreaterThan(0);
    }, 15_000);

    /** The widget paints on a timer of its own: unmounting the editor closes that road. */
    it('answers the trigger only while the editor is on the page', async () => {
        const { host, shown } = editorOf('{ "prop');
        const lines = host.querySelector('.view-lines');

        expect(lines).not.toBeNull();

        shown.setPosition({ column: '{ "prop'.length + 1, lineNumber: 1 });
        shown.focus();

        const action = shown.getAction('editor.action.triggerSuggest');

        expect(action).not.toBeNull();

        await action?.run();

        await vi.waitFor(
            () => {
                expect(host.querySelector('.suggest-widget')).not.toBeNull();
            },
            { timeout: 5_000 },
        );

        // The editor goes before the test does: the widget has no editor to paint on.
        shown.getContainerDomNode().remove();
        shown.dispose();

        await expect
            .poll(() => host.querySelector('.suggest-widget'), { timeout: 2_000 })
            .toBeNull();
    }, 15_000);
});
