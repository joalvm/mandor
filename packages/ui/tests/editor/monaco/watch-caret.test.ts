import { editor } from 'monaco-editor/editor/editor.api.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountEditor } from '../../../src/editor/monaco/mount-editor.js';
import { watchCaret } from '../../../src/editor/monaco/watch-caret.js';

const disposals: (() => void)[] = [];

function mountText(value: string): editor.ICodeEditor {
    const element = document.body.appendChild(document.createElement('div'));
    const target = {
        ariaLabel: 'Query',
        language: 'plaintext',
        modelKey: 'k',
        options: {},
    } as const;
    const mounted = mountEditor(element, { ...target, value }, vi.fn());
    const shown = editor.getEditors().find((each) => element.contains(each.getContainerDomNode()));

    disposals.push(mounted.dispose);

    if (shown === undefined) {
        throw new Error('nothing mounted');
    }

    return shown;
}

afterEach(() => {
    disposals.splice(0).forEach((dispose) => {
        dispose();
    });
    document.body.replaceChildren();
});

describe('the caret the person moves (watch-caret)', () => {
    it.each(['mouse', 'keyboard'])('says where the %s put it, with the text', (source) => {
        const shown = mountText('ab\ncd');
        const listener = vi.fn();

        disposals.push(watchCaret(shown, listener));
        shown.setPosition({ lineNumber: 2, column: 2 }, source);

        expect(listener).toHaveBeenCalledWith({ offset: 4, value: 'ab\ncd' });
    });

    /** A selection the app makes, or a text set from outside, is no choice of the person. */
    it('says nothing of a caret the app places', () => {
        const shown = mountText('ab\ncd');
        const listener = vi.fn();

        disposals.push(watchCaret(shown, listener));
        shown.setPosition({ lineNumber: 2, column: 2 });
        shown.setValue('xyz');

        expect(listener).not.toHaveBeenCalled();
    });

    it('stops saying anything once let go', () => {
        const shown = mountText('ab');
        const listener = vi.fn();

        watchCaret(shown, listener)();
        shown.setPosition({ lineNumber: 1, column: 2 }, 'mouse');

        expect(listener).not.toHaveBeenCalled();
    });
});
