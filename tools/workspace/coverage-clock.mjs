/**
 * The clock of the coverage run. That run starts Node without the optimizing compilers of V8
 * (`coverage-node-flags.mjs`), because an optimized function stops counting its calls, and a loop
 * over a hundred thousand keys that the compilers make fast then runs several times slower: the
 * same test that takes one second in any other run takes four in this one, and a budget of five
 * seconds written for the optimized code turns red over the compiler and not over the code (on a
 * hosted runner it did, at 5.5 s).
 *
 * A test that measures its own time, and the ceilings of the runner, go through `timeBudget`.
 * Every other run keeps the number it was written with; the coverage run, which `tools/coverage.mjs`
 * marks in the environment, takes it times the factor. A budget still catches what it was written
 * to catch (a loop that turns quadratic is thousands of times slower, not a few times), and a
 * hang is still cut, only later.
 *
 * Where the factor comes from: the node tests of the pure packages, all of them, run twice on two
 * cores (2026-12-18), with the compilers on and in the coverage run. The run as a whole took 1.7
 * times as long. The tests that measure their time, which are the CPU-bound ones, took between 2
 * and 4 times as long: a hundred thousand YAML keys went from 1.0 s to 4.1 s, the worst of them.
 * A hosted runner showed 2.2 times for the heaviest. A budget keeps its room if the factor is the
 * worst measure, 4, and half again for the machines that are slower than this one: 6.
 */

/** The variable `tools/coverage.mjs` sets for the run it starts; the run reads it, nothing else. */
export const coverageRunVariable = 'MANDOR_COVERAGE_RUN';

export const coverageClockFactor = 6;

/**
 * @param {number} ms what the test or the runner allows in a run with the compilers on
 * @returns {number} what it allows in the run it is in
 */
export function timeBudget(ms) {
    return process.env[coverageRunVariable] === '1' ? ms * coverageClockFactor : ms;
}
