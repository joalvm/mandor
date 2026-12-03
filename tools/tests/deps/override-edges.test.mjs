import { describe, expect, it } from 'vitest';

import {
    declaredByMandor,
    edgesOf,
    overrideEntries,
    verdictOf,
} from '../../deps/override-edges.mjs';

/** A lockfile cut to what the rules read: who asks for what, at which version. */
const PACKAGES = {
    '': { devDependencies: { lint: '2.0.0' } },
    'packages/app': { dependencies: { ws: '8.23.1', old: '1.0.0' } },
    'node_modules/old': { version: '1.0.0', dependencies: { ws: '~8.21.0', glob: '^13.0.6' } },
    'node_modules/new': { version: '2.0.0', dependencies: { ws: '^8.23.0' } },
    'node_modules/lint': { version: '2.0.0', dependencies: { minimatch: '^9.0.3' } },
    'node_modules/lint/node_modules/minimatch': { version: '11.0.10' },
    'node_modules/legacy': { version: '0.4.0', dependencies: { parseuri: '0.0.6' } },
};

function only(overrides) {
    const [entry] = overrideEntries(overrides);

    return { entry, edges: edgesOf(entry, PACKAGES) };
}

describe('the entries of the overrides', () => {
    it('name a nested one after its parent, and keep the path that writes it back', () => {
        expect(overrideEntries({ tar: '8.0.4', 'old@^1': { ws: '8.23.1' } })).toEqual([
            { key: 'tar', name: 'tar', range: '*', value: '8.0.4', path: ['tar'] },
            {
                key: 'old@^1 > ws',
                name: 'ws',
                range: '*',
                value: '8.23.1',
                path: ['old@^1', 'ws'],
                parent: { name: 'old', range: '^1' },
            },
        ]);
    });

    it('read the range of a key, scoped names included', () => {
        expect(overrideEntries({ '@scope/pkg@^2': '3.0.0' })[0]).toMatchObject({
            name: '@scope/pkg',
            range: '^2',
        });
    });

    it('refuse a nesting deeper than one parent, which the rules cannot read', () => {
        expect(() => overrideEntries({ old: { ws: { deeper: '1.0.0' } } })).toThrow('deeper');
    });
});

describe('the edges an override rewrites', () => {
    it('are the ones under its parent, when it has one', () => {
        expect(only({ old: { ws: '8.23.1' } }).edges).toEqual([
            { from: 'node_modules/old', spec: '~8.21.0' },
        ]);
    });

    it('are the ones whose range overlaps its key', () => {
        expect(only({ 'minimatch@^9.0.3': '11.0.10' }).edges).toEqual([
            { from: 'node_modules/lint', spec: '^9.0.3' },
        ]);
        expect(only({ 'minimatch@^10': '11.0.10' }).edges).toEqual([]);
    });
});

describe('the verdict on an override', () => {
    it('finds it needed while one dependent asks only for older versions', () => {
        const { entry, edges } = only({ old: { glob: '14.0.7' } });

        expect(verdictOf(entry, edges)).toMatchObject({ needed: true, heldBack: [] });
    });

    it('finds it no longer needed once every dependent accepts what it gives', () => {
        const { entry, edges } = only({ new: { ws: '8.23.1' } });

        expect(verdictOf(entry, edges).needed).toBe(false);
    });

    it('names the dependents it holds below what they ask', () => {
        const { entry, edges } = only({ new: { ws: '8.22.0' } });

        expect(verdictOf(entry, edges).heldBack).toEqual([
            { from: 'node_modules/new', spec: '^8.23.0' },
        ]);
    });

    it('names the dependents it hands a major they never asked for', () => {
        const { entry, edges } = only({ old: { glob: '14.0.7' } });

        expect(verdictOf(entry, edges).crossing).toEqual([
            { from: 'node_modules/old', spec: '^13.0.6' },
        ]);
    });

    it('keeps a copy of our own while anyone asks for the package it replaces', () => {
        const { entry, edges } = only({ parseuri: 'file:vendor/parseuri' });

        expect(verdictOf(entry, edges).needed).toBe(true);
        expect(verdictOf(entry, []).needed).toBe(false);
    });
});

describe('the versions Mandor asks for itself', () => {
    it('come from the root manifest and the workspaces, never from installed packages', () => {
        expect(declaredByMandor('ws', PACKAGES)).toEqual(['8.23.1']);
        expect(declaredByMandor('lint', PACKAGES)).toEqual(['2.0.0']);
    });
});
