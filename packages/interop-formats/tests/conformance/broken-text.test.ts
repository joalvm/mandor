import { describe, expect, it } from 'vitest';

import { brokenFilesOf } from './support/broken-text.js';
import { seededRandom, seedOf } from './support/seeded-random.js';

const FILES = [
    { path: 'a.yaml', text: 'one: 1\ntwo: 2\nthree: 3\n' },
    { path: 'b.yaml', text: 'x: 1\ny: 2\n' },
];

function drawn(seed: number): number[] {
    const random = seededRandom(seed);

    return Array.from({ length: 8 }, () => random.below(1000));
}

describe('seededRandom', () => {
    it('answers the same numbers for the same seed', () => {
        expect(drawn(7)).toEqual(drawn(7));
    });

    it('answers other numbers for another seed', () => {
        expect(drawn(7)).not.toEqual(drawn(8));
    });

    it('answers a whole number from zero up to below the limit', () => {
        expect(drawn(7).every((number) => Number.isInteger(number) && number < 1000)).toBe(true);
    });
});

describe('seedOf', () => {
    it('is the same for the same name and another for another one', () => {
        expect(seedOf('postman a.json')).toBe(seedOf('postman a.json'));
        expect(seedOf('postman a.json')).not.toBe(seedOf('postman b.json'));
    });
});

describe('brokenFilesOf', () => {
    it('answers the same variants for the same seed', () => {
        expect(brokenFilesOf(FILES, 40, 3)).toEqual(brokenFilesOf(FILES, 40, 3));
    });

    it('answers as many as it is asked, the empty file and the blank one first', () => {
        const variants = brokenFilesOf(FILES, 40, 3);

        expect(variants).toHaveLength(40);
        expect(variants.slice(0, 2).map(({ name }) => name.split(': ')[1])).toEqual([
            'empty',
            'only spaces',
        ]);
    });

    it('damages one file of the input and leaves the rest as they were', () => {
        const damaged = brokenFilesOf(FILES, 40, 3).map(
            ({ files }) => files.filter((file, place) => file.text !== FILES[place]?.text).length,
        );

        expect(damaged.every((count) => count <= 1)).toBe(true);
    });

    it.each(['cut at byte', 'changed to', 'deleted', 'repeated'])(
        'damages a file by the way that says %s',
        (way) => {
            expect(brokenFilesOf(FILES, 40, 3).some(({ name }) => name.includes(way))).toBe(true);
        },
    );
});
