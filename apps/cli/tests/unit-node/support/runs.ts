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
