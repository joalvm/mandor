import type { editor } from 'monaco-editor/editor/editor.api.js';

/** Where the caret stands, as an offset into the text, and the text it stands in. */
export type EditorCaret = { offset: number; value: string };

/** What moves a caret by the hand of the person; the rest is the app placing it. */
const BY_HAND: ReadonlySet<string> = new Set(['keyboard', 'mouse']);

/**
 * Says where the caret went each time the person moves it, by mouse or by key. A caret the app
 * places (a selection it makes, a text set from outside, the editor opening) says nothing: it is
 * no choice of the person. Hands back the way to stop listening.
 */
export function watchCaret(
    shown: editor.ICodeEditor,
    listener: (caret: EditorCaret) => void,
): () => void {
    const heard = shown.onDidChangeCursorPosition(({ position, source }) => {
        const model = shown.getModel();

        if (!BY_HAND.has(source) || model === null) {
            return;
        }

        listener({ offset: model.getOffsetAt(position), value: model.getValue() });
    });

    return () => {
        heard.dispose();
    };
}
