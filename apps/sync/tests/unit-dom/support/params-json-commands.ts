import { editorAt } from '@mandor/ui/testing/editors-in';
import type { PairNesting } from '@mandor/validate';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import * as fc from 'fast-check';
import { expect } from 'vitest';

import { flush } from './flush.js';
import {
    NESTINGS,
    bar,
    disabledOf,
    expectBarToSayTheRows,
    expectJsonToAgree,
    jsonRoot,
    jsonText,
    rowsOf,
    type ParamsModel,
} from './params-json-checks.js';

/** The request under test: the commands read and drive it through the window and the store. */
type ParamsReal = { resource: string };

type Command = fc.AsyncCommand<ParamsModel, ParamsReal>;

/** Pieces of text a person types into the JSON: words of it, half words, and plain noise. */
const JSON_CHUNKS = [
    '"a": 1',
    ', "z": ["x", "y"]',
    '{',
    '}',
    '// ',
    '"q": {"r": 2}',
    ',',
    '"k": "v"',
    '\n',
    ' ',
    '/* d */',
    '"',
    ':',
    '[',
    ']',
    '{{limit}}',
    '"tag": "a", "tag": "b"',
];

/** Pieces of text a person types into the bar: pairs, separators and what a url holds. */
const URL_CHUNKS = ['a=1', '&', '?', '&&', 'x=y&x=z', '%20', '{{limit}}', '=', ' ', 'page=2', '#h'];

function command(
    name: string,
    check: (model: ParamsModel) => boolean,
    run: (model: ParamsModel, real: ParamsReal) => Promise<void>,
): Command {
    return {
        check,
        run: async (model, real) => {
            await run(model, real);
            await flush();
            expectBarToSayTheRows(real.resource);
            await expectJsonToAgree(model, real.resource);
        },
        toString: () => name,
    };
}

function inJson(model: ParamsModel): boolean {
    return model.section === 'params' && model.view === 'json';
}

function inRows(model: ParamsModel): boolean {
    return model.section === 'params' && model.view === 'rows';
}

function inParams(model: ParamsModel): boolean {
    return model.section === 'params';
}

function anywhere(): boolean {
    return true;
}

function cutOf(text: string, at: number, cut: number): [string, string] {
    const start = at % (text.length + 1);

    return [text.slice(0, start), text.slice(Math.min(text.length, start + cut))];
}

/** A chunk typed into the JSON, at a place of the text: the rows do not move unless it reads. */
function typeCommand(at: number, chunk: string): Command {
    return command(
        `type ${JSON.stringify(chunk)} in the JSON at ${String(at)}`,
        inJson,
        async (_, real) => {
            const before = rowsOf(real.resource);
            const text = await jsonText();
            const [head, tail] = cutOf(text, at, 0);

            (await editorAt(0, jsonRoot())).typeOver(head + chunk + tail);

            if (within(jsonRoot()).queryByRole('status') !== null) {
                expect(rowsOf(real.resource)).toEqual(before);
            }
        },
    );
}

/** A piece of the text of the JSON taken out. */
function deleteCommand(at: number, length: number): Command {
    return command(
        `delete ${String(length)} of the JSON at ${String(at)}`,
        inJson,
        async (_, real) => {
            const before = rowsOf(real.resource);
            const text = await jsonText();
            const [head, tail] = cutOf(text, at, length);

            (await editorAt(0, jsonRoot())).typeOver(head + tail);

            if (within(jsonRoot()).queryByRole('status') !== null) {
                expect(rowsOf(real.resource)).toEqual(before);
            }
        },
    );
}

/** A chunk typed into the bar, which never takes away a row that is switched off. */
function urlCommand(at: number, cut: number, chunk: string): Command {
    return command(
        `type ${JSON.stringify(chunk)} in the bar at ${String(at)}`,
        anywhere,
        async (_, real) => {
            const before = disabledOf(rowsOf(real.resource));
            const field = bar();
            const [head, tail] = cutOf(field.textContent, at, cut);

            fireEvent.focus(field);
            field.textContent = head + chunk + tail;
            fireEvent.input(field);
            await flush();

            const after = disabledOf(rowsOf(real.resource));

            for (const row of before) {
                expect(after).toContain(row);
            }
        },
    );
}

/** A row of the table switched off: one more row is off, and the ones that were off stay. */
function offCommand(index: number): Command {
    return command(`turn row ${String(index)} off in the table`, inRows, async (_, real) => {
        const before = disabledOf(rowsOf(real.resource));
        const sending = screen.queryAllByRole('checkbox', {
            checked: true,
            name: 'Send this entry',
        });
        const row = sending[index % Math.max(sending.length, 1)];

        if (row === undefined) {
            return;
        }

        fireEvent.click(row);
        await flush();

        const after = disabledOf(rowsOf(real.resource));

        expect(after).toHaveLength(before.length + 1);

        for (const text of before) {
            expect(after).toContain(text);
        }
    });
}

/** The view of the params turned over: nothing about the rows changes by looking at them. */
function viewCommand(): Command {
    return command('switch the view of the params', inParams, async (model, real) => {
        const before = rowsOf(real.resource);

        if (model.view === 'rows') {
            fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
            await editorAt(0, jsonRoot());
        } else {
            fireEvent.click(screen.getByRole('button', { name: 'View as table' }));
        }

        model.view = model.view === 'rows' ? 'json' : 'rows';
        expect(rowsOf(real.resource)).toEqual(before);
    });
}

/** The style of the objects, offered only once a row sits inside one: the text stays where it was. */
function styleCommand(style: PairNesting): Command {
    return command(`write the objects as ${style}`, inJson, async () => {
        const opener = screen.queryByRole('button', { name: 'Nested objects' });

        if (opener === null) {
            return;
        }

        const text = await jsonText();

        fireEvent.keyDown(opener, { key: 'Enter' });
        fireEvent.click(
            await screen.findByRole('menuitemradio', { name: new RegExp(`^${style}`, 'iu') }),
        );
        await waitFor(() => {
            expect(screen.queryByRole('menu')).toBeNull();
        });
        expect(await jsonText()).toBe(text);
    });
}

/** The person goes to the headers and comes back: the rows are the same on both sides. */
function sectionCommand(): Command {
    return command('change of section', anywhere, async (model, real) => {
        const before = rowsOf(real.resource);
        const name = model.section === 'params' ? /^Headers/u : /^Params/u;

        fireEvent.mouseDown(screen.getByRole('tab', { name }));
        model.section = model.section === 'params' ? 'headers' : 'params';

        if (inJson(model)) {
            await editorAt(0, jsonRoot());
        }

        expect(rowsOf(real.resource)).toEqual(before);
    });
}

/** Every step a person can take over the params of a request, one arbitrary each. */
export const PARAMS_COMMANDS: readonly fc.Arbitrary<Command>[] = [
    fc
        .record({ at: fc.nat(), chunk: fc.constantFrom(...JSON_CHUNKS) })
        .map(({ at, chunk }) => typeCommand(at, chunk)),
    fc
        .record({ at: fc.nat(), length: fc.nat({ max: 12 }) })
        .map(({ at, length }) => deleteCommand(at, length)),
    fc
        .record({ at: fc.nat(), chunk: fc.constantFrom(...URL_CHUNKS), cut: fc.nat({ max: 4 }) })
        .map(({ at, chunk, cut }) => urlCommand(at, cut, chunk)),
    fc.nat().map(offCommand),
    fc.constant(viewCommand()),
    fc.constantFrom(...NESTINGS).map(styleCommand),
    fc.constant(sectionCommand()),
];
