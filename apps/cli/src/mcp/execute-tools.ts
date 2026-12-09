import {
    type CollectionRun,
    type CollectionRunDeps,
    type CollectionRunStep,
    memoryTokenStore,
    type RequestAnswer,
    runCollection,
    type TagFilter,
    type TokenStore,
} from '@mandor/runner';
import { fileExists, isFolder, itemFile } from '@mandor/store-fs';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

import { runDeps } from '../run/run-deps.js';
import { runEnvironment } from '../run/run-environment.js';
import { runValues } from '../run/run-values.js';
import { answerView } from './answer-view.js';
import type { McpContext } from './mcp-context.js';
import { findNode, nodeIdOf, type NodePlace } from './node-place.js';
import { jsonResult } from './tool-result.js';

/** What sends may change the world it reaches: a request can delete as well as read. */
const SENDS = { readOnlyHint: false, destructiveHint: true, openWorldHint: true } as const;

const TARGET = {
    environment: z
        .string()
        .optional()
        .describe('The environment, by its name or its id. Absent takes the default one.'),
    variables: z
        .record(z.string(), z.string())
        .optional()
        .describe(
            'Values for this send only, above the environment. A name the environment marks secret stays secret.',
        ),
};

const RUN_INPUT = z.object({
    id: z.string().describe('The id of a collection, folder or request, as list_items gives it.'),
    ...TARGET,
    tags: z.array(z.string()).optional().describe('Runs only the requests with one of these tags.'),
    excludeTags: z.array(z.string()).optional().describe('Leaves out requests with these tags.'),
    bail: z.boolean().optional().describe('Stops at the first request that does not pass.'),
});

type RunInput = z.infer<typeof RUN_INPUT>;

/**
 * What a tool keeps of each answer as the run goes, in order: the answer of a run of many
 * requests is let go as soon as it is told, or every body of the run would wait in memory.
 */
type Keep = (answer: RequestAnswer) => void;

type Skipped = RequestAnswer['skippedScripts'];

/**
 * The server as its sends see it: beside what it was started with, the tokens of OAuth2 it holds
 * for as long as it serves, so the calls of one agent ask the endpoint once and not each time.
 */
type ExecuteContext = McpContext & { tokens: TokenStore };

/** The deps of `mandor run`, but scripts run only if the person allowed them; else they are told. */
function executeDeps(context: ExecuteContext, keep: Keep): CollectionRunDeps {
    const allowed = context.allow.scripts;
    const deps = runDeps(context.io, {
        onEvent: (event) => {
            if (event.kind === 'finished') {
                keep(event);
            }
        },
        interrupt: () => undefined,
        caPaths: [],
    });

    return {
        ...deps,
        oauth: { store: context.tokens },
        scripts: { ...deps.scripts, approvals: { isApproved: () => Promise.resolve(allowed) } },
    };
}

function tagsOf({ tags = [], excludeTags = [] }: RunInput): TagFilter | undefined {
    return tags.length === 0 && excludeTags.length === 0
        ? undefined
        : { include: tags, exclude: excludeTags };
}

/**
 * Sends what a place names, as `mandor run` does. The process environment is read only when the
 * person allowed it: without it a secret has no value, and `{{name}}` goes as written.
 */
async function ran(
    context: ExecuteContext,
    { place, input }: { place: NodePlace; input: RunInput },
    keep: Keep,
    signal: AbortSignal,
): Promise<CollectionRun> {
    const { found, path } = place;
    const { chosen, environment } = await runEnvironment(found, input.environment ?? null);
    const env = context.allow.secretsEnv ? context.io.env : {};
    const values = await runValues({ found, environment, vars: [], env, agent: input.variables });
    const result = await runCollection(
        executeDeps(context, keep),
        {
            root: found.repo.root,
            repo: found.repo.id,
            readSecret: values.readSecret,
            handed: values.handed,
        },
        {
            workspaceId: found.workspace.id,
            path,
            environmentId: chosen,
            variables: values.variables,
            tags: tagsOf(input),
            bail: input.bail,
        },
        AbortSignal.any([context.io.signal, signal]),
    );

    if (!result.ok) {
        throw new Error(result.error.message);
    }

    return result.value;
}

/** A place that sends: Realtime sends over its connections, in the app, and nowhere else. */
async function sendable(context: McpContext, id: string): Promise<NodePlace> {
    const place = await findNode(context, id);

    if (place.found.workspace.kind !== 'sync') {
        throw new Error(
            `"${place.found.workspace.name}" is a workspace of Mandor Realtime: its messages go over a connection in the app, and nothing here sends them.`,
        );
    }

    return place;
}

/** A step as the agent reads it: by the id the other tools take, with the scripts it skipped. */
function stepView(place: NodePlace, step: CollectionRunStep, skipped: Skipped = []) {
    return {
        ...step,
        id: nodeIdOf(place.found.workspace.id, step.id),
        skippedScripts: skipped.map(({ name, level, event, bytes }) => ({
            name,
            level,
            event,
            bytes,
        })),
    };
}

async function sent(context: ExecuteContext, input: RunInput, signal: AbortSignal) {
    const place = await sendable(context, input.id);
    const { root } = place.found.repo;

    if (await isFolder(root, place.found.workspace.id, place.path)) {
        throw new Error(`"${input.id}" is a folder: run_collection runs what it holds.`);
    }

    if (!(await fileExists(itemFile(root, place.found.workspace.id, place.path)))) {
        throw new Error(`No request has the id "${input.id}". list_items gives the ids there are.`);
    }

    const answers: RequestAnswer[] = [];
    const run = await ran(
        context,
        { place, input },
        (answer) => {
            answers.push(answer);
        },
        signal,
    );
    const [step] = run.steps;
    const [answer] = answers;
    const response = answer?.response ?? null;

    if (step === undefined) {
        throw new Error(
            `"${input.id}" was not sent: ${run.unreadable[0]?.message ?? 'cancelled'}.`,
        );
    }

    return {
        ...stepView(place, step, answer?.skippedScripts),
        response: response === null ? null : answerView(response),
    };
}

async function collection(context: ExecuteContext, input: RunInput, signal: AbortSignal) {
    const place = await sendable(context, input.id);
    const skipped: Skipped[] = [];
    const run = await ran(
        context,
        { place, input },
        ({ skippedScripts }) => {
            skipped.push(skippedScripts);
        },
        signal,
    );
    const workspaceId = place.found.workspace.id;

    return {
        passed: run.passed,
        totals: run.totals,
        durationMs: run.durationMs,
        stopped: run.stopped,
        unreadable: run.unreadable.map((each) => ({ ...each, id: nodeIdOf(workspaceId, each.id) })),
        requests: run.steps.map((step, index) => stepView(place, step, skipped[index])),
    };
}

/**
 * The tools that send, only when the person started the server with `--allow-execute`: without
 * it they are not listed, and calling one is calling a tool that does not exist. Each sends to
 * the destination written in an item of the repo, where the person sees it. What they answer the
 * run already told with every secret hidden, the echoes of a server included.
 */
export function registerExecuteTools(server: McpServer, served: McpContext): void {
    const context = { ...served, tokens: memoryTokenStore() };

    server.registerTool(
        'send_request',
        {
            title: 'Send a request',
            description:
                'Sends one request of Request to the url written in it and answers its status, headers, body (cut at 32 KB) and the tests of its scripts.',
            inputSchema: z.object({ id: RUN_INPUT.shape.id, ...TARGET }),
            annotations: SENDS,
        },
        async (input, ctx) => jsonResult(await sent(context, input, ctx.mcpReq.signal)),
    );
    server.registerTool(
        'run_collection',
        {
            title: 'Run a collection',
            description:
                'Runs a collection, folder or request of Request in order and answers each request: status, tests, logs and why it failed. No bodies: send_request one to read its answer.',
            inputSchema: RUN_INPUT,
            annotations: SENDS,
        },
        async (input, ctx) => jsonResult(await collection(context, input, ctx.mcpReq.signal)),
    );
}
