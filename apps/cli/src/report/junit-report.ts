import { type CollectionRun, type CollectionRunStep, redactedText } from '@mandor/runner';

import { consoleText } from './console-text.js';
import { TRAIL } from './terminal-step.js';
import { xmlAttribute, xmlText } from './xml-text.js';

const NO_TIME = '0.000';

function seconds(ms: number): string {
    return (ms / 1000).toFixed(3);
}

/** Every value hidden of secrets before it is escaped: the escape would hide it from the match. */
function attributes(pairs: Record<string, string>): string {
    return Object.entries(pairs)
        .map(([name, value]) => ` ${name}="${xmlAttribute(redactedText(value))}"`)
        .join('');
}

function testcase(pairs: Record<string, string>, inner: string): string {
    if (inner === '') {
        return `    <testcase${attributes(pairs)}/>\n`;
    }

    return `    <testcase${attributes(pairs)}>\n${inner}    </testcase>\n`;
}

function problem(tag: 'error' | 'failure', type: string, message: string): string {
    return `      <${tag}${attributes({ type, message })}>${xmlText(redactedText(message))}</${tag}>\n`;
}

function suite(pairs: Record<string, string>, cases: readonly string[], out = ''): string {
    return `  <testsuite${attributes(pairs)}>\n${cases.join('')}${out}  </testsuite>\n`;
}

/** What the scripts of a request wrote, a line each behind its level, as CI shows beside it. */
function systemOut(step: CollectionRunStep): string {
    const lines = step.logs.map((log) => `[${log.level}] ${consoleText(log)}\n`).join('');

    if (lines === '') {
        return '';
    }

    return `    <system-out>${xmlText(redactedText(lines))}</system-out>\n`;
}

/** One request as a suite: the request is a case that errs when no answer came, each test another. */
function stepSuite(step: CollectionRunStep): string {
    const name = step.trail.join(TRAIL);
    const failures = step.tests.filter((test) => !test.passed).length;
    const request = testcase(
        { name: step.name, classname: name, time: seconds(step.durationMs) },
        step.error === null ? '' : problem('error', step.error.code, step.error.message),
    );
    const tests = step.tests.map((test) =>
        testcase(
            { name: test.name, classname: name, time: NO_TIME },
            test.passed ? '' : problem('failure', 'test', test.message ?? 'The test did not pass.'),
        ),
    );

    return suite(
        {
            name,
            tests: String(1 + step.tests.length),
            failures: String(failures),
            errors: String(step.error === null ? 0 : 1),
            time: seconds(step.durationMs),
        },
        [request, ...tests],
        systemOut(step),
    );
}

/** What could not be read, as errors of a suite of its own; none when everything was read. */
function unreadableSuite(run: CollectionRun): string {
    const count = String(run.unreadable.length);
    const cases = run.unreadable.map((each) =>
        testcase(
            { name: each.name, classname: each.id, time: NO_TIME },
            problem('error', 'unreadable', each.message),
        ),
    );

    if (cases.length === 0) {
        return '';
    }

    return suite(
        { name: 'unreadable', tests: count, failures: '0', errors: count, time: NO_TIME },
        cases,
    );
}

/**
 * The run as JUnit XML, the file CI systems draw test results from. Written by hand: the format
 * is a dozen elements, and every text in it goes through the same escape and the same redaction.
 */
export function junitReport(run: CollectionRun): string {
    const errors = run.steps.filter((step) => step.error !== null).length + run.unreadable.length;
    const tests = run.steps.length + run.totals.tests + run.unreadable.length;
    const head = attributes({
        name: 'mandor',
        tests: String(tests),
        failures: String(run.totals.testsFailed),
        errors: String(errors),
        time: seconds(run.durationMs),
    });
    const suites = run.steps.map(stepSuite).join('');

    return `<?xml version="1.0" encoding="UTF-8"?>\n<testsuites${head}>\n${suites}${unreadableSuite(run)}</testsuites>\n`;
}
