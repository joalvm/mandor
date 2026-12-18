import { describe, expect, it } from 'vitest';

import {
    settingNamesOf,
    wordsOf,
} from '../../../../../src/renderer/features/connections/lib/elsewhere-words.js';

describe('what the bar says of a socket dialed with something else', () => {
    it('speaks of the address whenever the address differs, whatever else does', () => {
        expect(wordsOf({ changes: ['address'], url: 'wss://x.test' })).toEqual({
            button: 'reconnectToAddress',
            pill: 'stateConnectedElsewhere',
        });
        expect(wordsOf({ changes: ['headers', 'address'], url: 'wss://x.test' }).pill).toBe(
            'stateConnectedElsewhere',
        );
    });

    it('speaks of the settings when only they differ', () => {
        expect(wordsOf({ changes: ['auth'], url: 'wss://x.test' })).toEqual({
            button: 'reconnectWithSettings',
            pill: 'stateConnectedPreviousSettings',
        });
    });

    it('names the groups of settings that differ, never the address, in the order they come', () => {
        expect(settingNamesOf(['address', 'headers', 'auth', 'options'])).toEqual([
            'changeHeaders',
            'changeAuth',
            'changeOptions',
        ]);
        expect(settingNamesOf(['address'])).toEqual([]);
    });
});
