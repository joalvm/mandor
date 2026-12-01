// The only barrel in the package. It states the public API and nothing else: inside the
// package every module imports the file that defines the symbol.

/// The session: the secrets this process learned, and the hiding every edge does before it writes.
export {
    forgetSessionSecrets,
    rememberSessionSecrets,
    sessionSecrets,
} from './secret/session-secrets.js';
export {
    answerRedactor,
    redactMessage,
    redactedDocument,
    redactedText,
} from './secret/redact-message.js';

/// The scripts: the chain of a send, the workers it runs on and what the scripts set.
export { approvalKey, type ApprovalSubject } from './script/approval-key.js';
export type { ChainEntry, ChainPlace, ScriptApprovals } from './script/chain-entries.js';
export type { ChainLogger, ChainResult } from './script/chain-output.js';
export {
    runChain,
    type ChainDeps,
    type ChainEnvironment,
    type ChainRun,
    type ChainSnapshot,
} from './script/run-chain.js';
export type { ScriptOutcome, ScriptSender } from './script/run-on-worker.js';
export {
    createScriptVariables,
    type ScriptVariableSet,
    type ScriptVariables,
    type ScriptVariablesPlace,
} from './script/script-variables.js';
export { failedReply } from './script/send-reply.js';
export {
    newScriptSlots,
    startScriptWorker,
    type ScriptChain,
    type ScriptChainOptions,
    type ScriptSlotsOptions,
} from './script/start-script-worker.js';
