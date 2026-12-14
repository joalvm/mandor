import type { CollectionRun, CollectionRunStep } from '@mandor/runner';

/** A secret a run learned: long enough to be hidden wherever it turns up. */
export const SECRET = 'tok_cli_secret_value';

export const PASSED: CollectionRunStep = {
    id: 'orders/create',
    name: 'Create',
    trail: ['Orders', 'Create'],
    method: 'POST',
    status: 201,
    durationMs: 12,
    tests: [{ name: 'is created', passed: true }],
    logs: [{ level: 'log', text: 'created 42' }],
    error: null,
    verified: true,
    failure: null,
    scriptsSkipped: false,
    passed: true,
};

export const FAILED: CollectionRunStep = {
    id: 'orders/list',
    name: 'List',
    trail: ['Orders', 'List'],
    method: 'GET',
    status: null,
    durationMs: 3,
    tests: [{ name: 'has items', passed: false, message: 'expected 1, got 0' }],
    logs: [],
    error: { code: 'request-unreachable', message: 'connect ECONNREFUSED' },
    verified: true,
    failure: 'error',
    scriptsSkipped: false,
    passed: false,
};

/** A run of the two, with one file it could not read. */
export const RUN: CollectionRun = {
    steps: [PASSED, FAILED],
    unreadable: [{ id: 'orders/broken', name: 'broken', message: 'not yaml' }],
    totals: { requests: 2, failed: 1, tests: 2, testsFailed: 1, unverified: 0 },
    durationMs: 1234,
    stopped: null,
    passed: false,
};

/** A request no test checked, which answered 200: it passes, and nobody verified it. */
export const UNVERIFIED: CollectionRunStep = {
    id: 'orders/ping',
    name: 'Ping',
    trail: ['Orders', 'Ping'],
    method: 'GET',
    status: 200,
    durationMs: 5,
    tests: [],
    logs: [],
    error: null,
    verified: false,
    failure: null,
    scriptsSkipped: false,
    passed: true,
};

/** A request a test checked, and the test failed over an answer that came. */
export const TEST_FAILED: CollectionRunStep = {
    id: 'orders/get',
    name: 'Get',
    trail: ['Orders', 'Get'],
    method: 'GET',
    status: 200,
    durationMs: 7,
    tests: [{ name: 'has the id', passed: false, message: 'expected 42, got 41' }],
    logs: [],
    error: null,
    verified: true,
    failure: 'tests',
    scriptsSkipped: false,
    passed: false,
};

/** A request no test checked, which a strict run failed for its status. */
export const STRICT_FAILED: CollectionRunStep = {
    id: 'orders/delete',
    name: 'Delete',
    trail: ['Orders', 'Delete'],
    method: 'DELETE',
    status: 500,
    durationMs: 9,
    tests: [],
    logs: [],
    error: null,
    verified: false,
    failure: 'status',
    scriptsSkipped: false,
    passed: false,
};

/**
 * Four requests, one of each way to end: passed on a test, failed on a test, passed on nothing a
 * test checked, and failed on its status in a strict run. Two failed, two are not verified.
 */
export const FOUR: CollectionRun = {
    steps: [PASSED, TEST_FAILED, UNVERIFIED, STRICT_FAILED],
    unreadable: [],
    totals: { requests: 4, failed: 2, tests: 2, testsFailed: 1, unverified: 2 },
    durationMs: 800,
    stopped: null,
    passed: false,
};
