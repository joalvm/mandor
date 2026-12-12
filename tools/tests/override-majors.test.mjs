import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import { edgesOf, overrideEntries } from '../deps/override-edges.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { overrides } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const { packages } = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));
const SCRIPT = /\.(?:c|m)?js$/u;

function escaped(text) {
    return text.replace(/[.*+?^${}()|[\]\\/]/gu, '\\$&');
}

/** The JavaScript files of an installed package, its own nested packages left out. */
function scripts(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);

        if (entry.isDirectory()) {
            return entry.name === 'node_modules' ? [] : scripts(path);
        }

        return SCRIPT.test(entry.name) ? [path] : [];
    });
}

/**
 * The names a file takes out of `name`: `{ a, b }` destructured, imported, or read off its binding.
 * A package loads a module through `require` or, for one that is an ES module, `dynamicImport`.
 */
function namesRead(source, name) {
    const quoted = `['"]${escaped(name)}['"]`;
    const from = `(?:require\\(\\s*${quoted}\\s*\\)|await\\s*\\(0,\\s*[\\w$]+\\.dynamicImport\\)\\(\\s*${quoted}\\s*\\))`;
    const listed = [
        ...source.matchAll(new RegExp(`\\{([^}]*)\\}\\s*=\\s*${from}`, 'gu')),
        ...source.matchAll(
            new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*['"]${escaped(name)}['"]`, 'gu'),
        ),
    ].flatMap(([, list]) => list.split(',').map((part) => part.split(/:|\sas\s/u)[0].trim()));
    const bindings = [
        ...source.matchAll(new RegExp(`(\\w+)\\s*=\\s*(?:[\\w.]*__import\\w*\\()?${from}`, 'gu')),
    ];
    const read = bindings.flatMap(([, binding]) =>
        [
            ...source.matchAll(
                new RegExp(`(?<![\\w$.'"/-])${binding}\\.([A-Za-z_$][\\w$]*)`, 'gu'),
            ),
        ].map(([, key]) => key),
    );

    return new Set([...listed, ...read].filter((key) => key !== '' && key !== 'default'));
}

/** What each dependent the override rewrites reads from the package and the version it gets lacks. */
function missingFor(key) {
    const entry = overrideEntries(overrides).find((each) => each.key === key);

    return edgesOf(entry, packages).flatMap(({ from }) => {
        const dir = join(ROOT, from);
        const given = createRequire(join(dir, 'package.json'))(entry.name);

        return scripts(dir).flatMap((file) =>
            [...namesRead(readFileSync(file, 'utf8'), entry.name)]
                .filter((name) => given[name] === undefined)
                .map((name) => `${relative(ROOT, file).split(sep).join('/')}: ${name}`),
        );
    });
}

/** The files of an installed package that load `name` at all. */
function readersOf(dependent, name) {
    const dir = join(ROOT, 'node_modules', dependent);

    return scripts(dir)
        .filter((file) => namesRead(readFileSync(file, 'utf8'), name).size > 0)
        .map((file) => relative(dir, file).split(sep).join('/'));
}

/**
 * The proof each override owes when it hands a dependent a major it never asked for: the names
 * the dependent reads are still there, and what a major changed beyond names is out of its way.
 * `tools/tests/overrides.test.mjs` asks for one `describe` here per such override, named by its
 * key.
 */
describe('tar', () => {
    it('keeps every name electron-builder and node-gyp read from it', () => {
        expect(missingFor('tar')).toEqual([]);
    });

    // tar 8 dropped its streams, and node-gyp pipes a download into `extract()`. It only runs
    // when an app rebuilds native modules, and neither has one: turning that on needs this first.
    it.each(['apps/async/electron-builder.yml', 'apps/sync/electron-builder.yml'])(
        'never reaches node-gyp, since %s rebuilds no native module',
        (path) => {
            expect(parse(readFileSync(join(ROOT, path), 'utf8')).npmRebuild).toBe(false);
        },
    );
});

describe('@electron/asar', () => {
    it('keeps every name electron-builder, @electron/universal and electron-winstaller read', () => {
        expect(missingFor('@electron/asar')).toEqual([]);
    });

    // asar 4 is an ES module. electron-builder 26 loads it that way for the app it packs and for
    // the file it checks, which is all it reads; the two that `require` it are never reached.
    it('is read by app-builder-lib only through its dynamic import', () => {
        expect(readersOf('app-builder-lib', '@electron/asar').toSorted()).toEqual([
            'out/asar/asarFileChecker.js',
            'out/asar/asarUtil.js',
        ]);
    });

    // @electron/universal merges the x64 and arm64 apps of one mac build, and electron-winstaller
    // makes the Squirrel installer. The apps build one app per mac architecture, and NSIS.
    it.each(['apps/async/electron-builder.yml', 'apps/sync/electron-builder.yml'])(
        'never reaches what only `require`s it, since %s builds no universal app and no Squirrel',
        (path) => {
            const { mac, win } = parse(readFileSync(join(ROOT, path), 'utf8'));
            const targets = [...mac.target, ...win.target];

            expect(targets.flatMap(({ arch }) => arch)).not.toContain('universal');
            expect(targets.map(({ target }) => target)).not.toContain('squirrel');
        },
    );
});

describe('minimatch@^9.0.3', () => {
    it('keeps every name @electron/universal reads from it', () => {
        expect(missingFor('minimatch@^9.0.3')).toEqual([]);
    });
});

describe('minimatch@^10', () => {
    it('keeps every name electron-builder and editorconfig read from it', () => {
        expect(missingFor('minimatch@^10')).toEqual([]);
    });
});

describe('js-beautify > glob', () => {
    it('keeps every name js-beautify reads from it', () => {
        expect(missingFor('js-beautify > glob')).toEqual([]);
    });

    it('is read only by the command line of js-beautify, which the app never loads', () => {
        expect(readersOf('js-beautify', 'glob')).toEqual(['js/lib/cli.js', 'js/src/cli.js']);
    });
});

describe('temp > rimraf', () => {
    it('keeps every name temp reads from it', () => {
        expect(missingFor('temp > rimraf')).toEqual([]);
    });

    // rimraf 4 dropped the callback: temp passes one to clean up what it made, and a call that
    // never answers is the whole difference. temp is reached only by electron-winstaller, which
    // makes the Squirrel installer, and neither app builds one.
    it.each(['apps/async/electron-builder.yml', 'apps/sync/electron-builder.yml'])(
        'never reaches temp, since %s has no Squirrel target',
        (path) => {
            const { win } = parse(readFileSync(join(ROOT, path), 'utf8'));

            expect(win.target.map(({ target }) => target)).not.toContain('squirrel');
        },
    );
});
