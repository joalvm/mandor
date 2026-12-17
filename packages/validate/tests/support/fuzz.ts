/** How many cases each property tries: enough to find a rare shape, few enough to stay fast. */
const RUNS = 5_000;

/** A fixed seed, so a property does not turn red without a change in the code. */
const SEED = 20_261_217;

/** The options every `fc.assert` of the pairs and their text takes. */
export const FUZZ = { numRuns: RUNS, seed: SEED };
