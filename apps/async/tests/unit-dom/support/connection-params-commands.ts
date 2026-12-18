import { editorAt } from '@mandor/ui/testing/editors-in';
import type { PairNesting } from '@mandor/validate';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import * as fc from 'fast-check';
import { expect } from 'vitest';

import { flush } from './flush.js';
import {
    NESTINGS,
    disabledOf,
    expectJsonToAgree,
    expectUrlToSayTheRows,
    jsonRoot,
    jsonText,
    rowsOf,
    type ConnectionParamsModel,
} from './connection-params-checks.js';

/** The dialog under test: the commands drive it through the window and read what it wrote. */
export type ConnectionParamsReal = {
    /** Draws the dialog open or closed, as the row of the connection does, without remounting it. */
    draw: (open: boolean) => void;
    resource: string;
};

type Command = fc.AsyncCommand<ConnectionParamsModel, ConnectionParamsReal>;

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
    '{{token}}',
    '"tag": "a", "tag": "b"',
];

function command(
    name: string,
    check: (model: ConnectionParamsModel) => boolean,
    run: (model: ConnectionParamsModel, real: ConnectionParamsReal) => Promise<void>,
): Command {
    return {
        check,
        run: async (model, real) => {
            await run(model, real);
            await flush();

            if (model.open && model.section === 'params') {
                expectUrlToSayTheRows();
            }

            if (model.open && model.section === 'params' && model.view === 'json') {
                await expectJsonToAgree(real.resource);
            }
        },
        toString: () => name,
    };
}

function inJson(model: ConnectionParamsModel): boolean {
    return model.open && model.section === 'params' && model.view === 'json';
}

function inRows(model: ConnectionParamsModel): boolean {
    return model.open && model.section === 'params' && model.view === 'rows';
}

function inParams(model: ConnectionParamsModel): boolean {
    return model.open && model.section === 'params';
}

function isOpen(model: ConnectionParamsModel): boolean {
    return model.open;
}

function isClosed(model: ConnectionParamsModel): boolean {
    return !model.open;
}

function cutOf(text: string, at: number, cut: number): [string, string] {
    const start = at % (text.length + 1);

    return [text.slice(0, start), text.slice(Math.min(text.length, start + cut))];
}

/** A text typed over the JSON: the rows do not move unless it reads. */
async function typeOver(head: string, tail: string, chunk = ''): Promise<void> {
    const before = rowsOf();

    (await editorAt(0, jsonRoot())).typeOver(head + chunk + tail);

    if (within(jsonRoot()).queryByRole('status') !== null) {
        expect(rowsOf()).toEqual(before);
    }
}

/** A chunk typed into the JSON, at a place of the text. */
function typeCommand(at: number, chunk: string): Command {
    return command(
        `type ${JSON.stringify(chunk)} in the JSON at ${String(at)}`,
        inJson,
        async () => {
            const [head, tail] = cutOf(await jsonText(), at, 0);

            await typeOver(head, tail, chunk);
        },
    );
}

/** A piece of the text of the JSON taken out. */
function deleteCommand(at: number, length: number): Command {
    return command(`delete ${String(length)} of the JSON at ${String(at)}`, inJson, async () => {
        const [head, tail] = cutOf(await jsonText(), at, length);

        await typeOver(head, tail);
    });
}

/** A row of the table switched off: one more row is off, and the ones that were off stay. */
function offCommand(index: number): Command {
    return command(`turn row ${String(index)} off in the table`, inRows, async () => {
        const before = disabledOf(rowsOf());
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

        const after = disabledOf(rowsOf());

        expect(after).toHaveLength(before.length + 1);

        for (const text of before) {
            expect(after).toContain(text);
        }
    });
}

/** The view of the params turned over: nothing about the rows changes by looking at them. */
function viewCommand(): Command {
    return command('switch the view of the params', inParams, async (model) => {
        const before = rowsOf();

        if (model.view === 'rows') {
            fireEvent.click(screen.getByRole('button', { name: 'View as JSON' }));
            await editorAt(0, jsonRoot());
        } else {
            fireEvent.click(screen.getByRole('button', { name: 'View as table' }));
        }

        model.view = model.view === 'rows' ? 'json' : 'rows';
        expect(rowsOf()).toEqual(before);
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

/** The reader goes to the headers and comes back: the rows are the same on both sides. */
function sectionCommand(): Command {
    return command('change of section', isOpen, async (model) => {
        const before = rowsOf();
        const name = model.section === 'params' ? 'Headers' : 'Params';

        fireEvent.click(screen.getByRole('option', { name }));
        model.section = model.section === 'params' ? 'headers' : 'params';

        if (inJson(model)) {
            await editorAt(0, jsonRoot());
        }

        expect(rowsOf()).toEqual(before);
    });
}

/** The dialog is closed while the connection stays open: the text is kept for the next time. */
function closeCommand(): Command {
    return command('close the dialog', isOpen, async (model, real) => {
        const before = rowsOf();

        model.text = inJson(model) ? await jsonText() : '';
        real.draw(false);
        model.open = false;
        await waitFor(() => {
            expect(screen.queryByRole('dialog')).toBeNull();
        });
        expect(rowsOf()).toEqual(before);
    });
}

/** The dialog opens again where it was left, and the text of the JSON is the one that was left. */
function reopenCommand(): Command {
    return command('open the dialog again', isClosed, async (model, real) => {
        const before = rowsOf();

        real.draw(true);
        model.open = true;

        if (inJson(model)) {
            await editorAt(0, jsonRoot());
            expect(await jsonText()).toBe(model.text);
        }

        expect(rowsOf()).toEqual(before);
    });
}

/** Every step a person can take over the params of a connection, one arbitrary each. */
export const CONNECTION_PARAMS_COMMANDS: readonly fc.Arbitrary<Command>[] = [
    fc
        .record({ at: fc.nat(), chunk: fc.constantFrom(...JSON_CHUNKS) })
        .map(({ at, chunk }) => typeCommand(at, chunk)),
    fc
        .record({ at: fc.nat(), length: fc.nat({ max: 12 }) })
        .map(({ at, length }) => deleteCommand(at, length)),
    fc.nat().map(offCommand),
    fc.constant(viewCommand()),
    fc.constantFrom(...NESTINGS).map(styleCommand),
    fc.constant(sectionCommand()),
    fc.constant(closeCommand()),
    fc.constant(reopenCommand()),
];
