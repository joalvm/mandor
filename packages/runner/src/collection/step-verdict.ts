import type { HttpResponse, ScriptTest } from '@mandor/schema';

/** Why a request of a run did not pass, in the order the rules look for it. */
export const STEP_FAILURES = ['error', 'tests', 'status', 'graphql-errors'] as const;

export type StepFailure = (typeof STEP_FAILURES)[number];

/** What a request of a run knows of how it went, before it is judged. */
export type StepVerdictInput = {
    /** No answer came, or a script of its answer ended in an error. */
    errored: boolean;
    tests: readonly ScriptTest[];
    /** The status the server answered with; null when no answer came. */
    status: number | null;
    graphqlErrors: HttpResponse['graphqlErrors'];
    /** A request no test checked fails on its status and its GraphQL errors. */
    strict: boolean;
};

export type StepVerdict = {
    /** A test of the request ran. */
    verified: boolean;
    failure: StepFailure | null;
};

/** The first status that is an error: 400 and up, the ones a client or a server gives up with. */
const FIRST_ERROR_STATUS = 400;

/**
 * Why a request did not pass, or null when it did. A request a test checked is judged by its
 * tests alone; one no test checked is judged by its answer, but only when the run is strict.
 */
function failureOf(input: StepVerdictInput): StepFailure | null {
    if (input.errored) {
        return 'error';
    }

    if (input.tests.some((test) => !test.passed)) {
        return 'tests';
    }

    if (!input.strict || input.tests.length > 0) {
        return null;
    }

    if (input.status !== null && input.status >= FIRST_ERROR_STATUS) {
        return 'status';
    }

    return (input.graphqlErrors?.count ?? 0) > 0 ? 'graphql-errors' : null;
}

/**
 * The one verdict of a request of a run, the one a terminal, a JSON, a JUnit and an agent all
 * tell: whether a test checked it, and why it failed if it did.
 */
export function stepVerdict(input: StepVerdictInput): StepVerdict {
    return { verified: input.tests.length > 0, failure: failureOf(input) };
}
