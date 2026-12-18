/**
 * The V8 flags the coverage run starts Node with: both optimizing compilers off.
 *
 * The v8 provider reads coverage from the engine, which counts a function's calls in its
 * bytecode. Once a function is hot, V8 recompiles it with Maglev or TurboFan, and that code stops
 * counting, and so does every function it inlines: the next snapshot leaves them out as if they
 * had not run. The node tests share one isolate between hundreds of files (`isolate: false`), so
 * what is hot when a file runs depends on which files its worker took before it. The same code and
 * the same tests then measure differently from one run to the next, and a branch that only one
 * file reaches (a `??` whose right side is the one case a single test passes) drops out of the
 * report and fails the gate.
 *
 * V8 documents it: "optimized functions no longer increment their invocation counter, and thus the
 * optimizing compiler must be disabled" (https://v8.dev/blog/javascript-code-coverage), and
 * `Coverage::SelectMode` in `src/debug/debug-coverage.cc` deoptimizes everything once, when
 * coverage starts, and never again. So the run that measures keeps the optimizing tiers off for
 * its whole life; the interpreter and the baseline compiler count exactly.
 */
export const coverageNodeFlags = ['--no-opt', '--no-maglev'];
