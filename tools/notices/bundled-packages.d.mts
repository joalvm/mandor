import type { Plugin } from 'vite';

export function bundledPackages(options: { outDir: string; root: string; target: string }): Plugin;
