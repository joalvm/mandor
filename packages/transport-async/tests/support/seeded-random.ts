/** 2^32: the generator's state is a 32-bit unsigned integer. */
const RANGE = 4_294_967_296;

/**
 * A congruential generator that gives the same sequence for the same seed, so a run that broke
 * something can be played again move by move. Numbers in [0, 1).
 */
export function seededRandom(seed: number): () => number {
    let state = seed >>> 0;

    return () => {
        state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;

        return state / RANGE;
    };
}
