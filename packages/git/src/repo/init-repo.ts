import { stat } from 'node:fs/promises';
import { join } from 'node:path';

import { run } from '../git/run.js';
import { commitAll } from './commit-all.js';
import { commitMessage } from './commit-message.js';
import { ensureRule } from './ensure-rule.js';
import { PRIVATE_RULE } from './private-dir.js';

/** Mandor names the first branch itself: what git would default to varies by machine. */
const BRANCH = 'main';

const IGNORE = { file: '.gitignore', rule: PRIVATE_RULE };

/** Without this, a file touched on the other platform comes back as a whole-file diff. */
const ATTRIBUTES = { file: '.gitattributes', rule: '* text=auto eol=lf' };

/**
 * Leaves `root` as a repo with the hygiene Mandor depends on and nothing pending. A
 * directory that is already a repository is adopted, never reinitialised: its history and
 * its branch are the user's, and `git init` over them is a surprise nobody asked for.
 */
export async function initRepo(root: string): Promise<void> {
    await ensureRepo(root);
    await ensureRule(join(root, IGNORE.file), IGNORE.rule);
    await ensureRule(join(root, ATTRIBUTES.file), ATTRIBUTES.rule);
    await commitAll(root, commitMessage({ kind: 'init-repo' }));
}

async function ensureRepo(root: string): Promise<void> {
    const adopted = await isRepo(root);

    if (adopted) {
        return;
    }

    await run(['init', '-b', BRANCH], root);
}

function isRepo(root: string): Promise<boolean> {
    return stat(join(root, '.git')).then(
        () => true,
        () => false,
    );
}
