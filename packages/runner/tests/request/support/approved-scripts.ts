import { startInProcessScriptWorker } from '@mandor/runner/testing/script-worker';

import { createScriptVariables } from '../../../src/script/script-variables.js';
import type { SendScripts } from '../../../src/request/request-scripts.js';

/** Every script approved, the switch on, and the real engine on the thread of the test. */
export function approvedScripts(): Pick<SendScripts, 'scripts' | 'scriptVariables'> {
    return {
        scripts: {
            startChain: (options) => startInProcessScriptWorker(options),
            approvals: { isApproved: () => Promise.resolve(true) },
            scriptsSwitch: { enabled: () => true },
        },
        scriptVariables: createScriptVariables(),
    };
}
