import { FormatInputError } from '@mandor/interop-core';

import type { MandorProblem } from './mandor-problems.js';

/**
 * The file refused to be read as a Mandor workspace. What was wrong travels with the error, so
 * the caller can say it without parsing again: as a line to read per problem, and as the
 * problems with the place each has in the file.
 */
export class MandorParseError extends FormatInputError {
    /** Each problem with its path, line and column; none when the file is not a workspace at all. */
    readonly located: readonly MandorProblem[];

    constructor(problems: string[], located: readonly MandorProblem[]) {
        super(problems, 'the file is not a Mandor workspace');

        this.name = 'MandorParseError';
        this.located = located;
    }
}
