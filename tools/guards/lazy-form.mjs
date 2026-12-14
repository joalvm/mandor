/**
 * A component the window loads apart is written in one form. The run of the tests follows the
 * load of each one (`mandor:tracked-lazy`, in `vitest.config.ts`) to fail the test that draws it
 * and ends before it arrived, and it can only follow the form it rewrites: another form would
 * load unseen, and the test that leaves it running would fail some other test instead.
 */

import { unrecognizedLazy } from '../workspace/lazy-form.mjs';

const IN_SOURCE = /^(?:packages|apps)\/[^/]+\/src\/.+\.tsx?$/;

/** @param {readonly {path: string, text: string}[]} files */
export function lazyFormProblems(files) {
    return files
        .filter((file) => IN_SOURCE.test(file.path))
        .flatMap((file) =>
            unrecognizedLazy(file.text).map(
                (line) =>
                    `${file.path}:${String(line)}: loads a component apart in a form the tests cannot follow. ` +
                    "Write it `lazy(async () => ({ default: (await import('./Name.js')).Name }))`.",
            ),
        );
}
