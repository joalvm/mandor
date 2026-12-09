/** The character that starts a sequence a terminal runs instead of showing. */
const ESCAPE = '\u001B';

/** What may follow an escape: a color, the one sequence a line of the CLI carries. */
const COLOR = /^\[[\d;]*m/u;

/** Every character a terminal shows as itself; any other moves the cursor, rings or runs. */
const NOT_SHOWN = /[^\t\n\x20-\x7E\xA0-\u{10FFFF}]/gu;

/** What follows one escape: its color kept whole, or its escape dropped and its text kept. */
function shownPart(part: string): string {
    const color = COLOR.exec(part)?.[0];

    if (color === undefined) {
        return part.replace(NOT_SHOWN, '');
    }

    return `${ESCAPE}${color}${part.slice(color.length).replace(NOT_SHOWN, '')}`;
}

/**
 * Text as a terminal may receive it: its colors, tabs and breaks, and no other control character.
 * A name, a log or a message of a run can come from a document someone else wrote or from what a
 * server answered, and a sequence in it would move the cursor over a line already told, set the
 * title of the window, or write to the clipboard of whoever reads.
 */
export function terminalText(text: string): string {
    const [first = '', ...rest] = text.split(ESCAPE);

    return [first.replace(NOT_SHOWN, ''), ...rest.map(shownPart)].join('');
}
