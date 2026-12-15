import { parseArgs } from 'node:util';

import { usageOf } from '../cli/usage-of.js';

const OPTIONS = {
    strict: { type: 'boolean' },
    json: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
} as const;

/** What `mandor validate` was asked: which file, and how strict and how to answer. */
type ValidateOptions = {
    /** The files as written; the command takes exactly one. */
    paths: string[];
    /** A key the contract does not know is an error and not a warning. */
    strict: boolean;
    json: boolean;
    help: boolean;
};

/** Reads the arguments of `mandor validate`; anything node does not take is a command written wrong. */
export function validateOptions(args: readonly string[]): ValidateOptions {
    const { values, positionals } = usageOf(() =>
        parseArgs({ args: [...args], options: OPTIONS, allowPositionals: true, strict: true }),
    );

    return {
        paths: positionals,
        strict: values.strict === true,
        json: values.json === true,
        help: values.help === true,
    };
}
