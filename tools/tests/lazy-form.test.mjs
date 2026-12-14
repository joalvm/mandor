import { describe, expect, it } from 'vitest';

import { sourceFiles } from '../design/source-files.mjs';
import { lazyFormProblems } from '../guards/lazy-form.mjs';

const PATH = 'apps/async/src/renderer/features/operations/OperationItemKind.tsx';

function check(text, path = PATH) {
    return lazyFormProblems([{ path, text }]);
}

describe('the form of a component loaded apart', () => {
    it('is the one form the run of the tests follows, in every component of the product', async () => {
        expect(lazyFormProblems(await sourceFiles())).toEqual([]);
    });

    it('passes the form the tests follow', () => {
        const text = [
            'const PanelLoaded = lazy(async () => ({',
            "    default: (await import('./Panel.js')).Panel,",
            '}));',
        ].join('\n');

        expect(check(text)).toEqual([]);
    });

    it('is caught when the component is loaded in another form, and says which one is accepted', () => {
        const text = ['', "const PanelLoaded = lazy(() => import('./Panel.js'));"].join('\n');
        const [problem] = check(text);

        expect(problem).toMatch(
            `${PATH}:2: loads a component apart in a form the tests cannot follow`,
        );
        expect(problem).toMatch(
            "lazy(async () => ({ default: (await import('./Name.js')).Name }))",
        );
    });

    it('is caught when one of two components is written in another form', () => {
        const text = [
            "const First = lazy(async () => ({ default: (await import('./First.js')).First }));",
            "const Second = lazy(async () => { return { default: (await import('./Second.js')).Second }; });",
        ].join('\n');

        expect(check(text)).toHaveLength(1);
    });

    it('leaves the lazy of a schema alone, and what is not source', () => {
        const text = 'const node = z.lazy(() => z.object({ children: z.array(node) }));';

        expect(check(text)).toEqual([]);
        expect(
            check(
                "const Plain = lazy(() => import('./Plain.js'));",
                'apps/async/tests/unit-dom/a.tsx',
            ),
        ).toEqual([]);
    });
});
