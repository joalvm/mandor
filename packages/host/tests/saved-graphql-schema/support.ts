import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { initRepo } from '@mandor/git';
import { createWorkspace, writeRepoTree } from '@mandor/store-fs';

import { copiedRepo, type RepoCopy } from '../support/copied-repo.js';

/** An SDL a formatter would rewrite: a carriage return, a tab and trailing blanks. */
export const ODD_SDL = ['type Query {\r', '\tping: String  ', '}', ''].join('\n');

/** The two files of a schema of the workspace `tienda`, as the repo names them. */
export function schemaPaths(id: string): string[] {
    return [
        `workspaces/tienda/graphql-schemas/${id}.graphql`,
        `workspaces/tienda/graphql-schemas/${id}.yaml`,
    ];
}

/** A schema written the way a person would, with an id this test knows. */
async function writeByHand(root: string, id: string, name: string): Promise<void> {
    const dir = join(root, 'workspaces', 'tienda', 'graphql-schemas');

    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `${id}.graphql`), ODD_SDL);
    await writeFile(join(dir, `${id}.yaml`), `# a la mano\nname: ${name}\n`);
}

/** A repo with the workspace `tienda` and the schemas Saga and Alfa, all of it committed. */
export function schemaRepo(): RepoCopy {
    return copiedRepo(async (root) => {
        await writeRepoTree(root, 'Demo');
        await createWorkspace(root, { id: 'tienda', name: 'Tienda', kind: 'sync' });
        await writeByHand(root, 'saga', 'Saga');
        await writeByHand(root, 'alfa', 'Alfa');
        await initRepo(root);
    });
}
