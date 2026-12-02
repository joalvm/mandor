import { parseArgs } from 'node:util';

import { listOf, textOf } from '../cli/option-value.js';
import { UsageError } from '../cli/usage-error.js';
import { usageOf } from '../cli/usage-of.js';

const OPTIONS = {
    json: { type: 'boolean' },
    repo: { type: 'string', multiple: true },
    origin: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
} as const;

/** What `mandor ls` was asked: what to list, from which repos, and how. */
export type ListOptions = {
    address: string | null;
    json: boolean;
    repos: string[];
    origin: string | null;
    help: boolean;
};

/** Reads the arguments of `mandor ls`; anything node does not take is a command written wrong. */
export function listOptions(args: readonly string[]): ListOptions {
    const { values, positionals } = usageOf(() =>
        parseArgs({ args: [...args], options: OPTIONS, allowPositionals: true, strict: true }),
    );
    const [address, ...extra] = positionals;

    if (extra.length > 0) {
        throw new UsageError(
            `ls takes one address, not ${String(positionals.length)}: quote one that has spaces.`,
        );
    }

    return {
        address: textOf(address),
        json: values.json === true,
        repos: listOf(values.repo),
        origin: textOf(values.origin),
        help: values.help === true,
    };
}
