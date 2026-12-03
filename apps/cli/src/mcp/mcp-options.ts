import { parseArgs } from 'node:util';

import { listOf, textOf } from '../cli/option-value.js';
import { usageOf } from '../cli/usage-of.js';

const OPTIONS = {
    repo: { type: 'string', multiple: true },
    origin: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
} as const;

/** What `mandor mcp` was started with: which repos it serves. */
export type McpOptions = { repos: string[]; origin: string | null; help: boolean };

/** Reads the arguments of `mandor mcp`; anything node does not take is a command written wrong. */
export function mcpOptions(args: readonly string[]): McpOptions {
    const { values } = usageOf(() =>
        parseArgs({ args: [...args], options: OPTIONS, allowPositionals: false, strict: true }),
    );

    return {
        repos: listOf(values.repo),
        origin: textOf(values.origin),
        help: values.help === true,
    };
}
