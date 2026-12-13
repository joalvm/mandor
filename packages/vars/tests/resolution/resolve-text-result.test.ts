import { describe, expect, it } from 'vitest';

import {
    gatherMissing,
    gatherUsed,
    gatherWithheld,
    gathering,
    type UsedVariable,
    withheldOf,
} from '../../src/resolution/resolve-text-result.js';

function used(name: string, level: UsedVariable['level'] = 'environment'): UsedVariable {
    return { name, level, secret: false };
}

describe('recording the variables a resolution used', () => {
    it('adds a name the first time it resolves', () => {
        const gathered = gathering();

        gatherUsed(gathered, used('host'));

        expect(gathered.used).toEqual([used('host')]);
    });

    /** A name resolves the same way every time within one resolution: the first entry says it all. */
    it('keeps a name once, with what the first resolution said', () => {
        const gathered = gathering();

        gatherUsed(gathered, used('host', 'environment'));
        gatherUsed(gathered, used('host', 'globals'));
        gatherUsed(gathered, used('port'));

        expect(gathered.used).toEqual([used('host', 'environment'), used('port')]);
    });
});

describe('recording the names nobody defined', () => {
    it('keeps one entry per name, with every offset it appeared at', () => {
        const gathered = gathering();

        gatherMissing(gathered, { name: 'host', positions: [0] });
        gatherMissing(gathered, { name: 'port', positions: [] });
        gatherMissing(gathered, { name: 'host', positions: [9, 20] });

        expect(gathered.missing).toEqual([
            { name: 'host', positions: [0, 9, 20] },
            { name: 'port', positions: [] },
        ]);
    });
});

describe('recording the secrets a resolution withheld', () => {
    it('leaves the result without the field when nothing was withheld', () => {
        const gathered = gathering();

        gatherWithheld(gathered);
        gatherWithheld(gathered, []);

        expect(withheldOf(gathered)).toEqual({});
    });

    it('adds each name once, in the order they came', () => {
        const gathered = gathering();

        gatherWithheld(gathered, ['token', 'key']);
        gatherWithheld(gathered, ['key', 'other', 'token']);

        expect(withheldOf(gathered)).toEqual({ withheld: ['token', 'key', 'other'] });
    });
});
