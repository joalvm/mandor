import { scriptNotice, type ScriptError } from '@mandor/schema';
import {
    SCRIPT_LIMITS,
    clampOutput,
    type ScriptEffect,
    type ScriptRunInput,
    type ScriptSnapshot,
} from '@mandor/script';

import { sortEntries, type ChainEntry, type ScriptApprovals } from './chain-entries.js';
import { outputOfRun, redactedResult, type ChainLogger, type ChainResult } from './chain-output.js';
import type { ScriptSender } from './run-on-worker.js';
import type {
    ScriptVariableSet,
    ScriptVariables,
    ScriptVariablesPlace,
} from './script-variables.js';
import type { ScriptChain, ScriptChainOptions } from './start-script-worker.js';

/** What a script sees, but its `info`: the chain writes that for each script. */
export type ChainSnapshot = Omit<ScriptSnapshot, 'info'>;

export type ChainRun = {
    entries: readonly ChainEntry[];
    snapshot: ChainSnapshot;
    /** The photo the next script starts on, after what this one asked for. */
    advance: (snapshot: ChainSnapshot, effects: readonly ScriptEffect[]) => ChainSnapshot;
    signal: AbortSignal;
    place: ScriptVariablesPlace;
    /** Answers a `sendRequest`; without it a script that sends is cut. */
    send?: ScriptSender | undefined;
};

/** Where the values a script set go when the environment of the run declares their names. */
export type ChainEnvironment = {
    /**
     * Writes into the environment of the place every value whose name it declares, and hands back
     * the sets it did not take: those stay in memory, as before.
     */
    keep(
        place: ScriptVariablesPlace,
        sets: readonly ScriptVariableSet[],
    ): Promise<readonly ScriptVariableSet[]>;
};

export type ChainDeps = {
    approvals: ScriptApprovals;
    /** Whether the scripts of this machine run; asked once per chain, never from the window. */
    scriptsSwitch: { enabled: () => boolean };
    variables: ScriptVariables;
    /** Where a value goes whose name the environment of the run declares; without it, memory. */
    environment?: ChainEnvironment | undefined;
    /** Where the scripts run: the workers of the app, or a double in a test. */
    startChain: (options: ScriptChainOptions) => ScriptChain;
    logger: ChainLogger;
    limits?: Partial<Record<'chainMs' | 'chainScripts', number>>;
    /** Starts the clock of the chain with its time; without it, the clock of the runtime. */
    clock?: ((ms: number) => AbortSignal) | undefined;
};

type Ran = Pick<ChainResult, 'effects' | 'logs' | 'tests' | 'error'>;

type Step = {
    run: ChainRun;
    deps: ChainDeps;
    chain: ScriptChain;
    signal: AbortSignal;
    timeout: AbortSignal;
};

const CANCELLED: ScriptError = { message: 'The run was cancelled', errorName: 'Cancelled' };

function isVar(effect: ScriptEffect): effect is Extract<ScriptEffect, { kind: 'var' }> {
    return effect.kind === 'var';
}

function chainMsOf(deps: ChainDeps): number {
    return deps.limits?.chainMs ?? SCRIPT_LIMITS.chainMs;
}

/** The signal that ends the chain once its time is up. */
function clockOf(deps: ChainDeps): AbortSignal {
    const ms = chainMsOf(deps);

    return deps.clock === undefined ? AbortSignal.timeout(ms) : deps.clock(ms);
}

/** Why a run ended with nothing to keep: its own error, the clock of the chain, or a cancel. */
function endOf(step: Step, error: ScriptError | undefined): ScriptError | undefined {
    if (step.timeout.aborted) {
        const limit = chainMsOf(step.deps);

        return {
            message: `The scripts ran longer than ${String(limit)} ms`,
            errorName: 'Timeout',
            limit,
        };
    }

    return error ?? (step.signal.aborted ? CANCELLED : undefined);
}

/**
 * Hands the environment the values of the names it declares, and gives back the rest for the
 * memory. A run that something moved past writes nothing there either; a write that fails leaves
 * every value in memory, where the run still sees it, and says so in the log.
 */
async function intoEnvironment(
    step: Step,
    generation: number,
    sets: readonly ScriptVariableSet[],
): Promise<readonly ScriptVariableSet[]> {
    const { run, deps } = step;

    if (deps.environment === undefined || deps.variables.generation(run.place) !== generation) {
        return sets;
    }

    try {
        const rest = await deps.environment.keep(run.place, sets);
        const left = new Set(rest.map(({ name }) => name));
        const taken = sets.filter(({ name }) => !left.has(name)).map(({ name }) => name);

        deps.variables.release(run.place, taken);

        return rest;
    } catch (error) {
        deps.logger.log(
            'warn',
            `a value a script set did not reach its environment: ${String(error)}`,
        );

        return sets;
    }
}

/** Runs one script on the photo; keeps what it set only if it ended clean and nothing moved on. */
async function runOne(step: Step, entry: ChainEntry, snapshot: ChainSnapshot): Promise<Ran> {
    const { run, deps } = step;
    const generation = deps.variables.generation(run.place);
    const info = { event: entry.event, name: entry.name };
    const input: ScriptRunInput = {
        event: entry.event,
        source: entry.source,
        snapshot: { ...snapshot, info },
    };
    const outcome = await step.chain.run(JSON.stringify(input), step.signal);
    const output = clampOutput(outputOfRun(outcome, entry, deps.logger), entry.event);
    const error = endOf(step, output.error);
    const { logs, tests } = output;

    if (error !== undefined) {
        return { effects: [], logs, tests, error: { ...error, ...info, level: entry.level } };
    }

    const sets = await intoEnvironment(step, generation, output.effects.filter(isVar));
    const full = deps.variables.apply(run.place, generation, sets) === 'full';
    const note = scriptNotice('variables-full');

    return { effects: output.effects, logs: full ? [...logs, note] : logs, tests };
}

/** Each script in order on the photo the one before left; the first error ends the chain. */
async function runEach(step: Step, runnable: readonly ChainEntry[]): Promise<Ran> {
    const ran: Ran = { effects: [], logs: [], tests: [] };
    let snapshot = step.run.snapshot;

    for (const entry of runnable) {
        const one = await runOne(step, entry, snapshot);

        ran.effects.push(...one.effects);
        ran.logs.push(...one.logs);
        ran.tests.push(...one.tests);

        if (one.error !== undefined) {
            return { ...ran, error: one.error };
        }

        snapshot = step.run.advance(snapshot, one.effects);
    }

    return ran;
}

/** One clock and one chain of workers for every script; the chain lets its workers go at the end. */
async function runAll(run: ChainRun, deps: ChainDeps, runnable: ChainEntry[]): Promise<Ran> {
    const timeout = clockOf(deps);
    const signal = AbortSignal.any([run.signal, timeout]);
    const chain = deps.startChain({ onSend: run.send });

    try {
        return await runEach({ run, deps, chain, signal, timeout }, runnable);
    } finally {
        chain.close();
    }
}

/** Why nothing of a chain runs, before a worker is asked for: the switch, or too many scripts. */
function refusalOf(deps: ChainDeps, count: number): Omit<ChainResult, 'variables'> | undefined {
    const empty = { effects: [], tests: [], skipped: [], switchedOff: 0 };
    const chainScripts = deps.limits?.chainScripts ?? SCRIPT_LIMITS.chainScripts;

    // The count is all the window needs to say it, once, in the language of the person.
    if (!deps.scriptsSwitch.enabled()) {
        return { ...empty, switchedOff: count, logs: [] };
    }

    if (count > chainScripts) {
        return {
            ...empty,
            logs: [scriptNotice('chain-too-long', { scripts: count, limit: chainScripts })],
        };
    }

    return undefined;
}

/**
 * Runs the scripts of a send in order. The switch of this machine is read here, never taken from
 * the window; a chain over the limit runs nothing; a script nobody approved is skipped and told,
 * and the others run. The whole chain shares one clock, and the first error ends it. What a script
 * set is kept when it ends clean, even if the next one fails. The shape of the request is the
 * caller's: `advance` says what the next script sees.
 */
export async function runChain(run: ChainRun, deps: ChainDeps): Promise<ChainResult> {
    const enabled = run.entries.filter((entry) => entry.enabled !== false);
    const values = (): Record<string, string> => deps.variables.values(run.place);

    if (enabled.length === 0) {
        return redactedResult(
            { effects: [], logs: [], tests: [], skipped: [], switchedOff: 0 },
            values(),
        );
    }

    const refusal = refusalOf(deps, enabled.length);

    if (refusal !== undefined) {
        return redactedResult(refusal, values());
    }

    const sorted = await sortEntries(enabled, run.place, deps.approvals);
    const ran: Ran =
        sorted.runnable.length === 0
            ? { effects: [], logs: [], tests: [] }
            : await runAll(run, deps, sorted.runnable);
    const logs = [...sorted.logs, ...ran.logs];

    return redactedResult({ ...ran, logs, skipped: sorted.skipped, switchedOff: 0 }, values());
}
