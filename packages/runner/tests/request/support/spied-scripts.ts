import { startInProcessScriptWorker } from '@mandor/runner/testing/script-worker';
import { scriptRunInputSchema, type ScriptRunInput } from '@mandor/script';

import type { SendScripts } from '../../../src/request/request-scripts.js';
import { approvedScripts } from './approved-scripts.js';

/** What `approvedScripts` gives, and every script the engine was handed, as the engine read it. */
export type SpiedScripts = Pick<SendScripts, 'scripts' | 'scriptVariables'> & {
    runs: ScriptRunInput[];
};

/** Every script approved and run for real, with what each one was given to start on kept. */
export function spiedScripts(): SpiedScripts {
    const approved = approvedScripts();
    const runs: ScriptRunInput[] = [];

    return {
        ...approved,
        runs,
        scripts: {
            ...approved.scripts,
            startChain: (options) => {
                const chain = startInProcessScriptWorker(options);

                return {
                    run: (input, signal) => {
                        runs.push(scriptRunInputSchema.parse(JSON.parse(input)));

                        return chain.run(input, signal);
                    },
                    close: () => {
                        chain.close();
                    },
                };
            },
        },
    };
}
