import { styleText } from 'node:util';

import { describe, expect, it } from 'vitest';

import { terminalText } from '../../../src/cli/terminal-text.js';

describe('text on its way to a terminal', () => {
    it('keeps colors, tabs, breaks and every printable character', () => {
        const text = `${styleText('green', '✓')}\tGET Órdenes › 🧾 Lista\n`;

        expect(terminalText(text)).toBe(text);
    });

    /** OSC 52 writes the clipboard of whoever reads; a title set with OSC 0 lies about the window. */
    it('drops the escape of any sequence that is no color, and keeps its text', () => {
        expect(terminalText('a\u001B]52;c;b3duZWQ=\u0007b')).toBe('a]52;c;b3duZWQ=b');
        expect(terminalText('a\u001B]0;title\u001B\\b')).toBe('a]0;title\\b');
        expect(terminalText('done\u001B[2J\u001B[1;1H')).toBe('done[2J[1;1H');
    });

    /** A carriage return or a backspace would write a ✓ over a ✗ already told. */
    it('drops every other control character, of both ranges and the delete', () => {
        expect(terminalText('✗ failed\r✓ passed\b\u007F\u0000\u009B\u0085')).toBe(
            '✗ failed✓ passed',
        );
    });
});
