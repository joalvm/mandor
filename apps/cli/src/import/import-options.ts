import { parseArgs } from 'node:util';

import { listOf, textOf } from '../cli/option-value.js';
import { usageOf } from '../cli/usage-of.js';

const OPTIONS = {
    workspace: { type: 'string' },
    prune: { type: 'boolean' },
    'dry-run': { type: 'boolean' },
    json: { type: 'boolean' },
    repo: { type: 'string', multiple: true },
    origin: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
} as const;

/** What `mandor import` was asked: what to read, into which workspace, and how. */
export type ImportOptions = {
    /** The files and folders of the document, as written. */
    paths: string[];
    /** The workspace it lands in, by name or id. */
    workspace: string | null;
    /** Also remove what the document wrote before and no longer carries. */
    prune: boolean;
    /** Tell what it would do, and write nothing. */
    dryRun: boolean;
    json: boolean;
    repos: string[];
    origin: string | null;
    help: boolean;
};

/** Reads the arguments of `mandor import`; anything node does not take is a command written wrong. */
export function importOptions(args: readonly string[]): ImportOptions {
    const { values, positionals } = usageOf(() =>
        parseArgs({ args: [...args], options: OPTIONS, allowPositionals: true, strict: true }),
    );

    return {
        paths: positionals,
        workspace: textOf(values.workspace),
        prune: values.prune === true,
        dryRun: values['dry-run'] === true,
        json: values.json === true,
        repos: listOf(values.repo),
        origin: textOf(values.origin),
        help: values.help === true,
    };
}
