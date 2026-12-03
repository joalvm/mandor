import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { workspacePackages } from '../workspace/workspace-packages.mjs';

/** The packages of the workspace an app names in its manifest, whatever the field. */
function namedBy(root, folder) {
    const manifest = JSON.parse(readFileSync(join(root, 'apps', folder, 'package.json'), 'utf8'));

    return Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }).filter((name) =>
        name.startsWith('@mandor/'),
    );
}

/**
 * The packages of the workspace a package loads when it runs. Its `devDependencies` are what its
 * tests run and the types it names: `runner` types the transport of Request and never loads it, so
 * a commit to that transport leaves Realtime as it was.
 */
function loadedBy(root, dir) {
    const manifest = JSON.parse(readFileSync(join(root, 'packages', dir, 'package.json'), 'utf8'));

    return Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies }).filter((name) =>
        name.startsWith('@mandor/'),
    );
}

/**
 * The folders whose commits change what an app ships: its own, and every package it reaches
 * through the manifests. A commit that only touches the other app, or the tooling, leaves this
 * app as it was, so it neither moves its version nor shows in its notes.
 */
export function appPaths(root, folder) {
    const packages = new Map(workspacePackages(root).map((each) => [each.name, each]));
    const reached = new Set();
    const pending = namedBy(root, folder);

    while (pending.length > 0) {
        const name = pending.pop();
        const found = packages.get(name);

        if (found !== undefined && !reached.has(name)) {
            reached.add(name);
            pending.push(...loadedBy(root, found.dir));
        }
    }

    const dirs = [...reached].map((name) => `packages/${packages.get(name)?.dir ?? ''}`);

    return [`apps/${folder}`, ...dirs.sort()];
}
