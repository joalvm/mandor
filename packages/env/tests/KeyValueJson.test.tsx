import { MessagesProvider } from '@mandor/i18n';
import type { RequestLine } from '@mandor/schema';
import { shellStore } from '@mandor/shell';
import { EditorRail, EditorRailFrame, TooltipProvider } from '@mandor/ui';
import { allByPart } from '@mandor/ui/testing';
import { editorAt, settleEditorRuntime, type TestEditor } from '@mandor/ui/testing/editors-in';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { KeyValueJson } from '../src/components/key-value-json/KeyValueJson.js';
import { KeyValueJsonActions } from '../src/components/key-value-json/KeyValueJsonActions.js';
import { KeyValueJsonText } from '../src/components/key-value-json/KeyValueJsonText.js';
import { keyValueDraftsStore } from '../src/key-value-drafts-store.js';

const RESOURCE = 'mandor://local/events/item/one';

function pair(key: string, value: string, extra: Partial<RequestLine> = {}): RequestLine {
    return { enabled: true, key, value, ...extra };
}

type JsonProps = { initial: readonly RequestLine[]; onClose?: () => void; table?: string };

/** The view with its rows held by an owner that writes them at once, the way both apps do. */
function Json({ initial, onClose = () => undefined, table = 'params' }: JsonProps) {
    const [lines, setLines] = useState(initial);

    return (
        <MessagesProvider preferences={{ language: 'es' }}>
            <TooltipProvider>
                <KeyValueJson
                    environment={undefined}
                    lines={lines}
                    onClose={onClose}
                    onLinesChange={setLines}
                    onVariablesChange={() => undefined}
                    resource={RESOURCE}
                    table={table}
                    title="Params"
                >
                    <EditorRailFrame>
                        <KeyValueJsonText />
                        <EditorRail label="Acciones">
                            <KeyValueJsonActions />
                        </EditorRail>
                    </EditorRailFrame>
                </KeyValueJson>
                <pre aria-label="Filas">
                    {lines
                        .map((line) => `${line.enabled ? '' : '// '}${line.key}=${line.value}`)
                        .join('|')}
                </pre>
            </TooltipProvider>
        </MessagesProvider>
    );
}

function rows(): string {
    return screen.getByLabelText('Filas').textContent;
}

/** The margin is drawn after the editor has read the text: it is waited for by what it shows. */
async function marked(editor: TestEditor): Promise<void> {
    await expect.poll(() => editor.marks().length).toBeGreaterThan(0);
}

async function unmarked(editor: TestEditor): Promise<void> {
    await expect.poll(() => editor.marks()).toEqual([]);
}

const UNREAD = 'El JSON está incompleto. Se usa lo último que se pudo leer.';

/** Opens the palette of the style of nested objects and picks the one named. */
async function chooseStyle(name: RegExp): Promise<void> {
    fireEvent.keyDown(screen.getByRole('button', { name: 'Objetos anidados' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitemradio', { name }));
}

afterEach(async () => {
    await settleEditorRuntime();
    cleanup();
    shellStore.getState().reset();
    keyValueDraftsStore.setState(keyValueDraftsStore.getInitialState(), true);
});

describe('the text of the JSON view', () => {
    it('is an editor of JSON with comments named for the table, holding the rows as an object', async () => {
        render(<Json initial={[pair('a', '1'), pair('b', 'x')]} />);

        const editor = await editorAt(0);

        expect(screen.getByRole('group', { name: 'Params como JSON' })).toBeVisible();
        expect(editor.language()).toBe('jsonc');
        expect(editor.text()).toBe('{\n    "a": 1,\n    "b": "x"\n}');
        expect(editor.wraps()).toBe(true);
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('writes the rows of what is typed, as it is typed, and leaves the text where it is', async () => {
        render(<Json initial={[pair('a', '1')]} />);

        const editor = await editorAt(0);

        editor.typeOver('{"a": 1,   "b": [1, 2]}');

        expect(rows()).toBe('a=1|b=1|b=2');
        expect(editor.text()).toBe('{"a": 1,   "b": [1, 2]}');
    });

    it('keeps the rows and says so under a text that is half written, and marks where it breaks', async () => {
        render(<Json initial={[pair('a', '1')]} />);

        const editor = await editorAt(0);

        editor.typeOver('{"a": 1, "b": ');

        expect(rows()).toBe('a=1');
        expect(screen.getByRole('status')).toHaveTextContent(UNREAD);
        await marked(editor);
    });

    it('takes the line away and writes the rows once the text is whole', async () => {
        render(<Json initial={[pair('a', '1')]} />);

        const editor = await editorAt(0);

        editor.typeOver('{"a": 1, "b": ');
        await marked(editor);
        editor.typeOver('{"a": 1, "b": 2}');

        expect(rows()).toBe('a=1|b=2');
        expect(screen.queryByRole('status')).toBeNull();
        await unmarked(editor);
    });

    it('is still the half written text when the view is drawn again', async () => {
        const first = render(<Json initial={[pair('a', '1')]} />);

        (await editorAt(0)).typeOver('{"a": 1, "b": ');
        first.unmount();
        await settleEditorRuntime();
        render(<Json initial={[pair('a', '1')]} />);

        expect((await editorAt(0)).text()).toBe('{"a": 1, "b": ');
        expect(screen.getByRole('status')).toHaveTextContent(UNREAD);
    });

    it('lets a trailing comma pass, since the table writes one after every row', async () => {
        render(<Json initial={[pair('a', '1')]} />);

        const editor = await editorAt(0);

        editor.typeOver('{"a": ');
        await marked(editor);
        editor.typeOver('{"a": 1,}');

        await unmarked(editor);
        expect(rows()).toBe('a=1');
    });

    it('turns the last row off with a line comment and marks nothing', async () => {
        render(<Json initial={[pair('a', '1'), pair('b', '2')]} />);

        const editor = await editorAt(0);

        editor.typeOver('{"a": ');
        await marked(editor);
        editor.typeOver('{\n    "a": 1,\n    // "b": 2\n}');

        await unmarked(editor);
        expect(rows()).toBe('a=1|// b=2');
    });

    it.each(['[1, 2]', '5', '"a"', 'true'])(
        'marks a text that is valid but is not an object, and writes no row for it: %s',
        async (text) => {
            render(<Json initial={[pair('a', '1')]} />);

            const editor = await editorAt(0);

            editor.typeOver(text);

            await expect
                .poll(() => editor.marks())
                .toEqual(['Se escribe como un objeto: { "clave": "valor" }']);
            expect(rows()).toBe('a=1');
            expect(screen.getByRole('status')).toHaveTextContent(UNREAD);
        },
    );

    it('writes no rows for an empty text, and marks nothing', async () => {
        render(<Json initial={[pair('a', '1')]} />);

        const editor = await editorAt(0);

        editor.typeOver('{"a": ');
        await marked(editor);
        editor.typeOver('');

        await unmarked(editor);
        expect(rows()).toBe('');
    });

    it('does not share its text with the other table of the resource', async () => {
        const first = render(<Json initial={[pair('a', '1')]} table="params" />);

        (await editorAt(0)).typeOver('{"a":   1}');
        first.unmount();
        await settleEditorRuntime();
        render(<Json initial={[pair('a', '1')]} table="urlencoded" />);

        expect((await editorAt(0)).text()).toBe('{\n    "a": 1\n}');
    });
});

describe('what the bar of the JSON view does', () => {
    it('goes back to the table from its first button', async () => {
        const onClose = vi.fn();

        render(<Json initial={[pair('a', '1')]} onClose={onClose} />);
        await editorAt(0);
        fireEvent.click(screen.getByRole('button', { name: 'Ver como tabla' }));

        expect(onClose).toHaveBeenCalledOnce();
    });

    it('lays the text out without changing a row', async () => {
        render(<Json initial={[pair('a', '1')]} />);

        const editor = await editorAt(0);

        editor.typeOver('{"a":1,"b":[1,2]}');
        fireEvent.click(screen.getByRole('button', { name: 'Formatear' }));

        await waitFor(() => {
            expect(editor.text()).toBe(
                '{\n    "a": 1,\n    "b": [\n        1,\n        2\n    ]\n}',
            );
        });
        expect(rows()).toBe('a=1|b=1|b=2');
    });

    it('offers no layout for a text that does not read', async () => {
        render(<Json initial={[pair('a', '1')]} />);

        const editor = await editorAt(0);

        editor.typeOver('{"a": ');
        fireEvent.click(screen.getByRole('button', { name: 'Formatear' }));
        await act(async () => {
            await Promise.resolve();
        });

        expect(editor.text()).toBe('{"a": ');
    });

    it('has no style to choose while no row sits inside an object', async () => {
        render(<Json initial={[pair('a', '1')]} />);
        await editorAt(0);

        expect(screen.queryByRole('button', { name: 'Objetos anidados' })).toBeNull();
        expect(
            screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
        ).toEqual(['Ver como tabla', 'Formatear']);
    });

    it('offers the style once a row sits inside an object, with an example of each', async () => {
        render(<Json initial={[pair('a[b]', '1')]} />);
        await editorAt(0);

        fireEvent.keyDown(screen.getByRole('button', { name: 'Objetos anidados' }), {
            key: 'Enter',
        });

        const menu = await screen.findByRole('menu');

        expect(allByPart('editor-rail-palette-note', menu).map((note) => note.textContent)).toEqual(
            ['a[b]=1', 'a.b=1', 'a={"b":1}'],
        );
        expect(screen.getByRole('menuitemradio', { name: /^Corchetes/u })).toBeChecked();
    });

    it('rewrites the text when the style changes, with the rows where they were', async () => {
        render(<Json initial={[pair('a[b]', '1')]} />);

        const editor = await editorAt(0);

        await chooseStyle(/^JSON/u);

        expect(rows()).toBe('a[b]=1');
        expect(editor.text()).toBe('{\n    "a[b]": 1\n}');
    });

    it('keeps a row turned off inside an object when the style changes, and the way back', async () => {
        render(<Json initial={[pair('x', '1'), pair('filter[to]', '', { enabled: false })]} />);

        const editor = await editorAt(0);
        const text = editor.text();

        await chooseStyle(/^JSON/u);

        expect(rows()).toBe('x=1|// filter[to]=');
        expect(screen.getByRole('button', { name: 'Objetos anidados' })).toBeVisible();

        await chooseStyle(/^Corchetes/u);

        expect(rows()).toBe('x=1|// filter[to]=');
        expect(editor.text()).toBe(text);
    });

    it('keeps every row, turned off, when the whole text is commented', async () => {
        render(<Json initial={[pair('a', '1'), pair('b[c]', '2', { description: 'nota' })]} />);

        const editor = await editorAt(0);
        const commented = editor
            .text()
            .split('\n')
            .map((line) => `// ${line}`)
            .join('\n');

        editor.typeOver(commented);

        expect(rows()).toBe('// a=1|// b[c]=2');
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('keeps the text that does not read, and the rows, when the style changes', async () => {
        render(<Json initial={[pair('a[b]', '1')]} />);

        const editor = await editorAt(0);

        editor.typeOver('{"a": {"b": ');
        await chooseStyle(/^Puntos/u);

        expect(editor.text()).toBe('{"a": {"b": ');
        expect(rows()).toBe('a[b]=1');
        expect(screen.getByRole('status')).toHaveTextContent(UNREAD);
    });
});
