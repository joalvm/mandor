#!/usr/bin/env node
/**
 * Where the minutes of a run of tests went, read off the reports Vitest writes with its `json`
 * reporter, and put where whoever opens the run sees them: the summary of the step. Nobody
 * downloads a log to find out that a file grew from ten seconds to forty; the table of the pull
 * request that made it grow says so.
 *
 * A run is a report: the name of `.vitest/tests-2.json` is the name of the run `tests-2`. The
 * time of a file is the span of its tests, from the first that started to the last that ended;
 * the reporter does not time what a file spends loading before them.
 *
 * Usage: `node tools/ci/test-timings.mjs .vitest/*.json`. It writes to `GITHUB_STEP_SUMMARY`, or
 * to the output when the run has none, and fails naming the report it could not read.
 */

import { appendFileSync, readFileSync } from 'node:fs';
import { basename, isAbsolute, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

/** How many files the table of the slowest names. */
const SLOWEST = 15;

function seconds(milliseconds) {
    return (milliseconds / 1_000).toFixed(1);
}

/** The path of a file as the repository spells it, and whole when it lies outside of it. */
function pathOf(name, root) {
    const inside = relative(root, name).replaceAll('\\', '/');

    if (isAbsolute(inside) || inside === '..' || inside.startsWith('../')) {
        return name.replaceAll('\\', '/');
    }

    return inside;
}

/**
 * @typedef {{ project: string; path: string; milliseconds: number }} TimedFile
 * @typedef {{ label: string; files: TimedFile[]; tests: number; wall: number; sum: number }} Run
 */

/**
 * @param {string} label what the run is called
 * @param {{ numTotalTests: number; startTime: number; testResults: { name: string; startTime: number; endTime: number }[] }} report
 * @param {string} root the folder the paths of the files are read from
 * @returns {Run}
 */
export function readRun(label, report, root) {
    const files = report.testResults.map(({ name, startTime, endTime }) => ({
        project: label,
        path: pathOf(name, root),
        milliseconds: Math.max(0, endTime - startTime),
    }));
    const ended = Math.max(report.startTime, ...report.testResults.map((file) => file.endTime));

    return {
        label,
        files,
        tests: report.numTotalTests,
        wall: ended - report.startTime,
        sum: files.reduce((total, file) => total + file.milliseconds, 0),
    };
}

/**
 * @param {readonly { files: readonly TimedFile[] }[]} runs
 * @returns {TimedFile[]} the slowest files of every run together, the slowest first
 */
export function slowestFiles(runs) {
    return runs
        .flatMap((run) => run.files)
        .toSorted((a, b) => b.milliseconds - a.milliseconds || a.path.localeCompare(b.path))
        .slice(0, SLOWEST);
}

function table(header, rows) {
    return [
        `| ${header.join(' | ')} |`,
        `| ${header.map((_, index) => (index < 2 ? '---' : '---:')).join(' | ')} |`,
        ...rows.map((row) => `| ${row.join(' | ')} |`),
    ];
}

/**
 * @param {readonly Run[]} runs
 * @returns {string} the two tables, in Markdown
 */
export function summarize(runs) {
    const slowest = slowestFiles(runs).map((file) => [
        file.project,
        `\`${file.path}\``,
        seconds(file.milliseconds),
    ]);
    const totals = runs.map((run) => [
        run.label,
        String(run.files.length),
        String(run.tests),
        seconds(run.wall),
        seconds(run.sum),
    ]);

    return [
        `### The ${String(SLOWEST)} slowest test files`,
        '',
        ...table(['Project', 'File', 'Seconds'], slowest),
        '',
        '### Total per project',
        '',
        ...table(['Project', 'Files', 'Tests', 'Wall (s)', 'Sum of files (s)'], totals),
        '',
    ].join('\n');
}

function readReport(path) {
    try {
        return JSON.parse(readFileSync(path, 'utf8'));
    } catch (error) {
        throw new Error(`Cannot read the test report ${path}: ${String(error)}`, { cause: error });
    }
}

/**
 * @param {readonly string[]} paths the reports of the runs
 * @param {string} root the folder the paths of the files are read from
 * @returns {string}
 */
export function reportOf(paths, root) {
    if (paths.length === 0) {
        throw new Error('The command names no report to read: pass `.vitest/*.json`.');
    }

    return summarize(paths.map((path) => readRun(basename(path, '.json'), readReport(path), root)));
}

/** The tables go to the summary of the step when the run has one, and to the output when not. */
function write(tables, summary) {
    if (summary === undefined) {
        console.log(tables);

        return;
    }

    appendFileSync(summary, tables);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    try {
        write(reportOf(process.argv.slice(2), process.cwd()), process.env['GITHUB_STEP_SUMMARY']);
    } catch (error) {
        console.error(String(error));
        process.exitCode = 1;
    }
}
