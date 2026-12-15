const MULTIPLIER = 1_664_525;
const INCREMENT = 1_013_904_223;
const SPAN = 2 ** 32;
const START = 17;
const SPREAD = 31;

/** A source of numbers that answers the same sequence for the same seed, so a failure comes back. */
export type SeededRandom = {
    /** A whole number from 0 up to, and not including, `limit`. */
    below(limit: number): number;
};

/** A linear congruential generator: five lines are enough for what a test needs of chance. */
export function seededRandom(seed: number): SeededRandom {
    let state = seed >>> 0;

    return {
        below(limit) {
            state = (Math.imul(state, MULTIPLIER) + INCREMENT) >>> 0;

            return Math.floor((state / SPAN) * limit);
        },
    };
}

/** The seed a name gives: the same name, the same seed, and one apart from another's. */
export function seedOf(name: string): number {
    return Array.from(name, (character) => character.codePointAt(0) ?? 0).reduce(
        (seed, code) => (Math.imul(seed, SPREAD) + code) >>> 0,
        START,
    );
}
