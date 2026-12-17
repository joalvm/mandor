import { parseArgs } from 'node:util';

import { commaListOf, listOf, textOf } from '../cli/option-value.js';
import { UsageError } from '../cli/usage-error.js';
import { usageOf } from '../cli/usage-of.js';
import { writtenFormatIds } from '../import/app-imports.js';

const OPTIONS = {
    format: { type: 'string' },
    id: { type: 'string' },
    tags: { type: 'string', multiple: true },
    'exclude-tags': { type: 'string', multiple: true },
    out: { type: 'string' },
    repo: { type: 'string', multiple: true },
    origin: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
} as const;

/** What `mandor export` was asked: what to take out of which workspace, in which format. */
export type ExportOptions = {
    address: string | null;
    id: string | null;
    /** The id of the format to write, as the apps list it; empty only with `--help`. */
    format: string;
    /** Export only the items that wear one of these tags; empty exports them all. */
    tags: string[];
    /** Leave out the items that wear one of these tags. */
    excludeTags: string[];
    /** The file or folder to write; null, or `-`, is stdout. */
    out: string | null;
    repos: string[];
    origin: string | null;
    help: boolean;
};

/** Reads the arguments of `mandor export`; anything node does not take is a command written wrong. */
export function exportOptions(args: readonly string[]): ExportOptions {
    const { values, positionals } = usageOf(() =>
        parseArgs({ args: [...args], options: OPTIONS, allowPositionals: true, strict: true }),
    );
    const [address, ...extra] = positionals;
    const help = values.help === true;

    if (extra.length > 0) {
        throw new UsageError(
            `export takes one address, not ${String(positionals.length)}: quote one that has spaces.`,
        );
    }

    if (values.format === undefined && !help) {
        throw new UsageError(
            `Name the format to write with --format: ${writtenFormatIds().join(', ')}.`,
        );
    }

    return {
        address: textOf(address),
        id: textOf(values.id),
        format: values.format ?? '',
        tags: commaListOf(values.tags),
        excludeTags: commaListOf(values['exclude-tags']),
        out: textOf(values.out),
        repos: listOf(values.repo),
        origin: textOf(values.origin),
        help,
    };
}
