import type { Output, Tone } from '../cli/cli-io.js';
import type { FileProblem, FileReport } from './workspace-file-report.js';

/** The tone each severity is told in. */
const TONE_OF: Record<FileProblem['severity'], Tone> = { error: 'red', warning: 'yellow' };

/** How many of a thing, with its name in the plural when there are not exactly one. */
function counted(count: number, name: string): string {
    return `${String(count)} ${name}${count === 1 ? '' : 's'}`;
}

/** A problem as a line: where it is, how serious, which field of the file and what is wrong. */
function problemLine(file: string, problem: FileProblem, out: Output): string {
    const place = out.paint('dim', `${file}:${String(problem.line)}:${String(problem.column)}`);
    const field = problem.path === '' ? '(file)' : problem.path;

    return `${place}  ${out.paint(TONE_OF[problem.severity], problem.severity)}  ${field}  ${problem.message}`;
}

/** The last line: what the file comes to, once its problems are told. */
function summaryOf(file: string, report: FileReport): string {
    const errors = report.problems.filter(({ severity }) => severity === 'error').length;
    const warnings = report.problems.length - errors;

    if (errors > 0) {
        const ofWarnings = warnings > 0 ? ` and ${counted(warnings, 'warning')}` : '';

        return `${file} has ${counted(errors, 'error')}${ofWarnings}.`;
    }

    return warnings > 0
        ? `${file} is valid, with ${counted(warnings, 'warning')}.`
        : `${file} is valid.`;
}

/**
 * The report as a person reads it: one line per problem, `file:line:column`, how serious, the
 * field and what is wrong, then what the file comes to. Errors are red and warnings yellow in a
 * terminal, and plain in a pipe.
 */
export function validateText(file: string, report: FileReport, out: Output): string {
    const lines = report.problems.map((problem) => problemLine(file, problem, out));

    return `${[...lines, summaryOf(file, report)].join('\n')}\n`;
}
