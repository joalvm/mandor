import type { AppAbout } from '@mandor/ipc';
import { redact } from '@mandor/vars';

/** What a diagnosis is made of: who the app is, what it is set to and the end of its log. */
export type DiagnosticsInput = {
    about: AppAbout;
    /** Which feed of updates the app follows, as the person chose it. */
    channel: string;
    /** The folder of the person: the one place their name is written in a path. */
    home: string;
    /** The language of the interface, as the window last said it. */
    language: string;
    /** The last lines of the log, oldest first, as they are on disk. */
    lines: readonly string[];
    /**
     * The secret values of this session and the ones the machine keeps, as they are now and not as
     * they were when written.
     */
    secrets: readonly string[];
};

const NO_LINES = 'No log lines.';

/** What stands where the folder of the person was. */
const HOME_MARK = '~';

/** What ends the name of a folder: a longer name is another folder. */
const NAME_CONTINUES = '(?![\\p{L}\\p{N}_])';

const TRAILING_SEPARATORS = /[\\/]+$/u;

/**
 * The text a person copies into a report of a fault: the header the About section copies, the
 * language and the channel of updates, and the end of the log. It is made to be read by whoever
 * answers the report, so it is not translated, and it is read by the person before it is shared,
 * so nothing in it is a surprise.
 *
 * Two things leave it, because the report goes where the person pastes it: the secret values, of
 * the session and kept by the machine, and the folder of the person, whose name is in every path
 * of their machine. A value marked secret after its line was written is hidden as well: the lines
 * are hidden as the secrets are now, not as they were when written.
 */
export function diagnosticsText(input: DiagnosticsInput): string {
    const { about } = input;

    return [
        `${about.name} ${about.version}`,
        `Electron ${about.electron} · Chromium ${about.chrome} · Node ${about.node}`,
        `Platform ${about.platform} ${about.system} ${about.arch}`,
        `Language ${input.language} · Update channel ${input.channel}`,
        '',
        ...logSection(input),
    ].join('\n');
}

function logSection(input: DiagnosticsInput): string[] {
    if (input.lines.length === 0) {
        return [NO_LINES];
    }

    // The lines are hidden as one text: a value that runs over several of them is a value still.
    const hidden = redact(input.lines.join('\n'), input.secrets);
    const caseless = input.about.platform === 'win32';

    return [
        `Last log lines (${String(input.lines.length)}):`,
        hideFolder(hidden, input.home, caseless),
    ];
}

/**
 * Replaces the folder of the person by `~` wherever a line spells it: as the system writes it,
 * with the other separator, and with its backslashes doubled as a line of JSON has them. A home
 * that is a root, or a drive, is left alone: replacing it would take every path of the log with it.
 */
function hideFolder(text: string, home: string, caseless: boolean): string {
    const folder = home.replace(TRAILING_SEPARATORS, '');

    if (!folder.includes('/') && !folder.includes('\\')) {
        return text;
    }

    const names = spellingsOfFolder(folder).map(literal).join('|');
    const pattern = new RegExp(`(?:${names})${NAME_CONTINUES}`, caseless ? 'giu' : 'gu');

    return text.replace(pattern, HOME_MARK);
}

function spellingsOfFolder(folder: string): string[] {
    const forward = folder.replaceAll('\\', '/');
    const backward = forward.replaceAll('/', '\\');

    return [backward.replaceAll('\\', '\\\\'), backward, forward];
}

/** A name as a pattern that matches those letters and nothing else: a dot in it is a dot. */
function literal(name: string): string {
    return name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
}
