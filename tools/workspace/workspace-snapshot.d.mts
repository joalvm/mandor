import type { Tree } from './disk-by-name.mjs';

/** The files of one workspace by path from its folder, and what each holds. */
export function snapshotOf(files: Record<string, string>): Record<string, string>;
export function workspaceFiles(tree: Tree, directory: string): Promise<Record<string, string>>;
