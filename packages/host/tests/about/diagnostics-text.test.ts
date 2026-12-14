import type { AppAbout } from '@mandor/ipc';
import { REDACTED } from '@mandor/vars';
import { describe, expect, it } from 'vitest';

import { diagnosticsText, type DiagnosticsInput } from '../../src/about/diagnostics-text.js';

const ABOUT: AppAbout = {
    arch: 'x64',
    chrome: '140.0.0.0',
    electron: '40.0.0',
    icon: '',
    name: 'Mandor Request',
    node: '24.0.0',
    platform: 'win32',
    system: '10.0.26100',
    version: '0.1.0',
};

const LINUX: AppAbout = { ...ABOUT, platform: 'linux' };

/** The header takes four lines, a blank one and the title of the log: what follows is the log. */
const LINES_BEFORE_THE_LOG = 6;

function input(overrides: Partial<DiagnosticsInput> = {}): DiagnosticsInput {
    return {
        about: ABOUT,
        channel: 'beta',
        home: 'C:\\Users\\ana',
        language: 'es',
        lines: [],
        secrets: [],
        ...overrides,
    };
}

/** What became of the lines of the log, so a case reads them without the header above. */
function logOf(text: string): string[] {
    return text.split('\n').slice(LINES_BEFORE_THE_LOG);
}

describe('the text of the diagnostics', () => {
    it('names the app, what runs it, the language and the channel of updates, then says the log is empty', () => {
        expect(diagnosticsText(input())).toBe(
            [
                'Mandor Request 0.1.0',
                'Electron 40.0.0 · Chromium 140.0.0.0 · Node 24.0.0',
                'Platform win32 10.0.26100 x64',
                'Language es · Update channel beta',
                '',
                'No log lines.',
            ].join('\n'),
        );
    });

    it('counts the lines of the log and keeps them in the order they were written', () => {
        const text = diagnosticsText(
            input({ lines: ['10:00 info first', '10:01 warn second', '10:02 error third'] }),
        );

        expect(text.split('\n').slice(4)).toEqual([
            '',
            'Last log lines (3):',
            '10:00 info first',
            '10:01 warn second',
            '10:02 error third',
        ]);
    });
});

describe('the secrets in the text of the diagnostics', () => {
    const PLAIN = 's3cr3t value/Z';
    const AS_PATH = encodeURIComponent(PLAIN);
    const AS_QUERY = 's3cr3t+value%2FZ';
    const LINES = [
        `10:00 info header Authorization: ${PLAIN}`,
        `10:01 info GET https://api.example.test/${AS_PATH}/items`,
        `10:02 info GET https://api.example.test/items?token=${AS_QUERY}`,
    ];

    /** Without this the cases below could pass over a line that never held the secret. */
    it('would be in the log as written, in the three ways a url spells it', () => {
        const text = diagnosticsText(input({ lines: LINES }));

        expect(text).toContain(PLAIN);
        expect(text).toContain(AS_PATH);
        expect(text).toContain(AS_QUERY);
    });

    it('never reaches the text, whichever way a line spelled it', () => {
        const text = diagnosticsText(input({ lines: LINES, secrets: [PLAIN] }));

        expect(text).not.toContain('s3cr3t');
        expect(logOf(text)).toEqual([
            `10:00 info header Authorization: ${REDACTED}`,
            `10:01 info GET https://api.example.test/${REDACTED}/items`,
            `10:02 info GET https://api.example.test/items?token=${REDACTED}`,
        ]);
    });

    it('is hidden even when it was marked after its line was written', () => {
        const written = ['10:00 info sent late-marked-value to the server'];

        expect(diagnosticsText(input({ lines: written }))).toContain('late-marked-value');
        expect(
            diagnosticsText(input({ lines: written, secrets: ['late-marked-value'] })),
        ).not.toContain('late-marked-value');
    });

    /** A key that runs over several lines is cut by the lines of the file, not by the secret. */
    it('is hidden when its value runs over several lines of the log', () => {
        const key = '-----BEGIN KEY-----\nabc123def456\n-----END KEY-----';
        const text = diagnosticsText(
            input({
                lines: [
                    '10:00 info sent -----BEGIN KEY-----',
                    'abc123def456',
                    '-----END KEY----- ok',
                ],
                secrets: [key],
            }),
        );

        expect(text).not.toContain('abc123def456');
        expect(text).not.toContain('BEGIN KEY');
        expect(logOf(text)).toEqual([`10:00 info sent ${REDACTED} ok`]);
    });
});

describe('the folder of the person in the text of the diagnostics', () => {
    it('is gone from every way a Windows log writes it', () => {
        const text = diagnosticsText(
            input({
                lines: [
                    'open C:\\Users\\ana\\AppData\\mandor.log',
                    'open C:/Users/ana/Documents/Mandor',
                    'open c:\\users\\ANA\\Desktop',
                    '{"path":"C:\\\\Users\\\\ana\\\\x"}',
                ],
            }),
        );

        expect(logOf(text)).toEqual([
            'open ~\\AppData\\mandor.log',
            'open ~/Documents/Mandor',
            'open ~\\Desktop',
            '{"path":"~\\\\x"}',
        ]);
        expect(text).not.toContain('Users');
        expect(text).not.toMatch(/\bana\b/iu);
    });

    it('is gone from a home that ends in a separator', () => {
        const text = diagnosticsText(
            input({ home: 'C:\\Users\\ana\\', lines: ['open C:\\Users\\ana\\x'] }),
        );

        expect(logOf(text)).toEqual(['open ~\\x']);
    });

    /** On a system that tells `/home/ana` from `/HOME/ANA`, the second is another folder. */
    it('is told by its case only where the system tells it', () => {
        const text = diagnosticsText(
            input({
                about: LINUX,
                home: '/home/ana',
                lines: ['open /home/ana/work', 'open /HOME/ANA/work'],
            }),
        );

        expect(logOf(text)).toEqual(['open ~/work', 'open /HOME/ANA/work']);
    });

    /** `~bel` would hand over what the name of another folder goes on with. */
    it('is not cut out of the name of a longer folder', () => {
        const text = diagnosticsText(
            input({
                about: LINUX,
                home: '/home/ana',
                lines: ['open /home/anabel/work', 'open "/home/ana"', 'open /home/ana.'],
            }),
        );

        expect(logOf(text)).toEqual(['open /home/anabel/work', 'open "~"', 'open ~.']);
    });

    /** The folder is a name, never a pattern: a dot or a bracket in it means itself. */
    it('is read as the letters it is made of', () => {
        const text = diagnosticsText(
            input({
                home: 'C:\\Users\\a.na (x)+',
                lines: ['open C:\\Users\\a.na (x)+\\f', 'open C:\\Users\\abna (x)+\\f'],
            }),
        );

        expect(logOf(text)).toEqual(['open ~\\f', 'open C:\\Users\\abna (x)+\\f']);
    });

    /** A home that is a root would turn every path of the log into `~`. */
    it.each(['', '/', '\\', 'C:\\', 'C:'])('is left alone when the home is %j', (home) => {
        const lines = ['open /var/log/mandor', 'open C:\\Windows\\Temp'];

        expect(logOf(diagnosticsText(input({ home, lines })))).toEqual(lines);
    });
});
