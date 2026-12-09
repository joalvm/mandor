import { spawn } from 'node:child_process';

/** Where the system tells a program to keep its temporary files, in every spelling Windows has. */
const TEMPORARY = ['TMPDIR', 'TMP', 'TEMP'];

/** A child that has not ended by then hangs: the smoke says so instead of waiting out the job. */
const DEADLINE_MS = 30_000;

/**
 * What the child reads from the system: no variable of Mandor, so the run reads only what the
 * smoke hands it, and a temporary folder of its own, so whatever a run leaves there shows.
 */
function childEnv(tmp) {
    const kept = Object.entries(process.env).filter(([name]) => {
        const upper = name.toUpperCase();

        return !upper.startsWith('MANDOR_') && !TEMPORARY.includes(upper);
    });

    return {
        ...Object.fromEntries(kept),
        ...Object.fromEntries(TEMPORARY.map((name) => [name, tmp])),
    };
}

/** The built program as a CI job or an agent starts it, with `args`. */
export function startMandor(place, args) {
    return spawn(process.execPath, [place.entry, ...args], { env: childEnv(place.tmp) });
}

/** How the child ended and what it wrote; past the deadline it is killed, and that shows. */
export function outcome(child) {
    return new Promise((done, fail) => {
        const out = [];
        const err = [];
        // timing-policy: a deadline, not a wait: the child ends on its own long before it.
        const deadline = setTimeout(() => child.kill('SIGKILL'), DEADLINE_MS);

        child.stdout.on('data', (chunk) => out.push(chunk));
        child.stderr.on('data', (chunk) => err.push(chunk));
        child.on('error', fail);
        child.on('close', (code, signal) => {
            clearTimeout(deadline);
            done({
                code,
                signal,
                stdout: Buffer.concat(out).toString('utf8'),
                stderr: Buffer.concat(err).toString('utf8'),
            });
        });
    });
}

/** Fails with what the command wrote, so the log of the job shows why. */
export function expectThat(holds, what, result) {
    if (!holds) {
        throw new Error(
            `${what}\nexit code: ${String(result.code)} (signal ${String(result.signal)})\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
        );
    }
}
