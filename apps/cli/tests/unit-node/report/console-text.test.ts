import { describe, expect, it } from 'vitest';

import { consoleText } from '../../../src/report/console-text.js';

describe('a line of the console of the scripts, as text', () => {
    it('is what the script wrote', () => {
        expect(consoleText({ level: 'info', text: 'seen 200' })).toBe('seen 200');
    });

    it('is the code of a notice of the run, and its values when it has any', () => {
        expect(consoleText({ level: 'warn', notice: 'chain-too-long' })).toBe('chain-too-long');
        expect(
            consoleText({
                level: 'warn',
                notice: 'secret-unreadable',
                params: { name: 'token', count: 2 },
            }),
        ).toBe('secret-unreadable name=token count=2');
    });
});
