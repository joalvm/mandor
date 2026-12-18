import { ROOT_GROUP_ID } from '@mandor/ipc';
import type { RequestLine } from '@mandor/schema';
import { shellStore } from '@mandor/shell';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useKeyValueJson } from '../src/components/key-value-json/useKeyValueJson.js';
import { keyValueDraftsStore } from '../src/key-value-drafts-store.js';

const RESOURCE = 'mandor://local/events/item/one';

function pair(key: string, value: string, extra: Partial<RequestLine> = {}): RequestLine {
    return { enabled: true, key, value, ...extra };
}

/** What an app does: it holds the rows and writes them the moment it is told, in the same call. */
function owned(initial: readonly RequestLine[], resource = RESOURCE, table = 'params') {
    const onWrite = vi.fn<(lines: readonly RequestLine[]) => void>();
    const view = renderHook(() => {
        const [lines, setLines] = useState(initial);
        const json = useKeyValueJson({
            lines,
            onLinesChange: (next) => {
                onWrite(next);
                setLines(next);
            },
            resource,
            table,
        });

        return { json, lines, setLines };
    });

    return { ...view, onWrite };
}

function rowsOf(lines: readonly RequestLine[]): string[] {
    return lines.map((line) => `${line.enabled ? '' : '// '}${line.key}=${line.value}`);
}

afterEach(() => {
    cleanup();
    shellStore.getState().reset();
    keyValueDraftsStore.setState(keyValueDraftsStore.getInitialState(), true);
});

describe('the JSON view of the rows of a table', () => {
    it('shows the rows as an object, one member each, with the indent of the editors', () => {
        const { result } = owned([pair('a', '1'), pair('b', 'x')]);

        expect(result.current.json.text).toBe('{\n    "a": 1,\n    "b": "x"\n}');
        expect(result.current.json.unread).toBe(false);
    });

    it('shows an empty table as an empty object', () => {
        expect(owned([]).result.current.json.text).toBe('{}');
    });

    it('writes the rows a text says, in the same call, and the text stays as it was typed', () => {
        const { onWrite, result } = owned([pair('a', '1')]);

        act(() => {
            result.current.json.onTextChange('{"a": 1,   "b": 2}');
        });

        expect(rowsOf(result.current.lines)).toEqual(['a=1', 'b=2']);
        expect(onWrite).toHaveBeenCalledTimes(1);
        expect(result.current.json.text).toBe('{"a": 1,   "b": 2}');
        expect(result.current.json.unread).toBe(false);
    });

    it('writes nothing for a text that only changes its layout or its commas', () => {
        const { onWrite, result } = owned([pair('a', '1')]);

        act(() => {
            result.current.json.onTextChange('{ "a" : 1 , }');
        });
        act(() => {
            result.current.json.onTextChange('{\n"a":\n1}');
        });

        expect(onWrite).not.toHaveBeenCalled();
        expect(result.current.json.text).toBe('{\n"a":\n1}');
    });

    it('keeps a half written text, writes no row for it and says it is unread', () => {
        const { onWrite, result } = owned([pair('a', '1')]);
        const before = result.current.lines;

        act(() => {
            result.current.json.onTextChange('{"a": 1, "b": ');
        });

        expect(onWrite).not.toHaveBeenCalled();
        expect(result.current.lines).toBe(before);
        expect(result.current.json.text).toBe('{"a": 1, "b": ');
        expect(result.current.json.unread).toBe(true);
    });

    it('keeps the half written text when the view is drawn again from nothing', () => {
        const first = owned([pair('a', '1')]);

        act(() => {
            first.result.current.json.onTextChange('{"a": 1, "b": ');
        });
        first.unmount();

        const second = owned(first.result.current.lines);

        expect(second.result.current.json.text).toBe('{"a": 1, "b": ');
        expect(second.result.current.json.unread).toBe(true);
    });

    it('writes the rows once the text is whole, and stops saying it is unread', () => {
        const { result } = owned([pair('a', '1')]);

        act(() => {
            result.current.json.onTextChange('{"a": 1, "b": ');
        });
        act(() => {
            result.current.json.onTextChange('{"a": 1, "b": 2}');
        });

        expect(rowsOf(result.current.lines)).toEqual(['a=1', 'b=2']);
        expect(result.current.json.unread).toBe(false);
    });

    it('takes back the text the rows say when somebody else changes the rows', () => {
        const { result } = owned([pair('a', '1')]);

        act(() => {
            result.current.json.onTextChange('{"a":   1}');
        });
        act(() => {
            result.current.setLines([pair('a', '1'), pair('z', '9')]);
        });

        expect(result.current.json.text).toBe('{\n    "a": 1,\n    "z": 9\n}');
        expect(result.current.json.unread).toBe(false);
    });

    it('leaves a half written text where it is while the rows stand as they were', () => {
        const { result } = owned([pair('a', '1')]);

        act(() => {
            result.current.json.onTextChange('{"a": 1, ');
        });
        act(() => {
            result.current.setLines([pair('a', '1')]);
        });

        expect(result.current.json.text).toBe('{"a": 1, ');
    });

    it('gives a row cut from the text and pasted back everything it carried', () => {
        const carried = pair('a', '1', {
            description: 'edad',
            meta: { type: 'number' },
            required: true,
            schema: '{"type":"number"}',
        });
        const { result } = owned([pair('b', '2'), carried]);

        act(() => {
            result.current.json.onTextChange('{"b": 2}');
        });
        act(() => {
            result.current.json.onTextChange('{"b": 2, "a": 1}');
        });

        expect(result.current.lines[1]).toMatchObject({
            key: 'a',
            meta: { type: 'number' },
            required: true,
            schema: '{"type":"number"}',
            value: '1',
        });
    });

    it('turns the last row off with a line comment, and the other rows stay on', () => {
        const { result } = owned([pair('a', '1'), pair('b', '2')]);

        act(() => {
            result.current.json.onTextChange('{\n    "a": 1,\n    // "b": 2\n}');
        });

        expect(rowsOf(result.current.lines)).toEqual(['a=1', '// b=2']);
        expect(result.current.json.unread).toBe(false);
    });

    it('does not touch the text while the owner writes the rows it was just handed', () => {
        const { result } = owned([pair('a', '1')]);
        const typed = '{"a":1,"b":2}';

        act(() => {
            result.current.json.onTextChange(typed);
        });

        expect(result.current.json.text).toBe(typed);
    });
});

describe('the style a table of pairs writes its objects in', () => {
    const NESTED = [pair('a[b]', '1'), pair('a[c]', '2')];

    it('is the one the rows already use, and only shows its palette for nested rows', () => {
        const nested = owned(NESTED);
        const flat = owned([pair('a', '1')]);

        expect(nested.result.current.json.nesting).toBe('brackets');
        expect(nested.result.current.json.nested).toBe(true);
        expect(nested.result.current.json.text).toBe(
            '{\n    "a": {\n        "b": 1,\n        "c": 2\n    }\n}',
        );
        expect(flat.result.current.json.nested).toBe(false);
        expect(owned([pair('a', '{"b":1}')]).result.current.json.nesting).toBe('json');
    });

    it('is fixed by the first edit, so the rows cannot change it halfway through a sentence', () => {
        const { result } = owned(NESTED);

        act(() => {
            result.current.json.onTextChange('{"a": {"b": 1, "c": 3}}');
        });

        expect(shellStore.getState().sections[`${RESOURCE} params-nesting`]).toBe('brackets');
    });

    it('is the one chosen, and the rows are written again in it without changing', () => {
        const { result } = owned(NESTED);

        act(() => {
            result.current.json.onNestingChange('json');
        });

        expect(result.current.json.nesting).toBe('json');
        expect(result.current.json.text).toBe('{\n    "a[b]": 1,\n    "a[c]": 2\n}');
        expect(result.current.lines).toEqual(NESTED);
        expect(result.current.json.nested).toBe(true);
    });

    it('is kept, and the text with it, when the text is half written', () => {
        const { result } = owned(NESTED);

        act(() => {
            result.current.json.onTextChange('{"a": {"b": ');
        });
        act(() => {
            result.current.json.onNestingChange('dots');
        });

        expect(result.current.json.nesting).toBe('dots');
        expect(result.current.json.text).toBe('{"a": {"b": ');
        expect(result.current.lines).toEqual(NESTED);
    });

    it('leaves the same rows after going to another style and back', () => {
        const { result } = owned(NESTED);

        act(() => {
            result.current.json.onNestingChange('json');
        });
        act(() => {
            result.current.json.onNestingChange('brackets');
        });

        expect(result.current.lines).toEqual(NESTED);
        expect(result.current.json.text).toBe(
            '{\n    "a": {\n        "b": 1,\n        "c": 2\n    }\n}',
        );
    });

    it('goes back to what the rows use when what was kept is not a style', () => {
        shellStore.getState().setSection(`${RESOURCE} params-nesting`, 'old');

        expect(owned(NESTED).result.current.json.nesting).toBe('brackets');
    });
});

describe('the texts of two tables', () => {
    it('are not shared by the tables of one resource', () => {
        const params = owned([pair('a', '1')], RESOURCE, 'params');
        const fields = owned([pair('a', '1')], RESOURCE, 'urlencoded');

        act(() => {
            params.result.current.json.onTextChange('{"a":   1}');
        });

        expect(params.result.current.json.text).toBe('{"a":   1}');
        expect(fields.result.current.json.text).toBe('{\n    "a": 1\n}');
    });

    it('are let go with the tab that held the resource', () => {
        shellStore
            .getState()
            .openTab(ROOT_GROUP_ID, { id: 'one', kind: 'item', resource: RESOURCE });

        const { result } = owned([pair('a', '1')]);

        act(() => {
            result.current.json.onTextChange('{"a":   1}');
        });
        act(() => {
            shellStore.getState().closeTab(ROOT_GROUP_ID, 'one');
        });

        expect(keyValueDraftsStore.getState().drafts[RESOURCE]).toBeUndefined();
    });
});
