/**
 * The one form in which the window loads a component apart:
 *
 *     lazy(async () => ({ default: (await import('./Name.js')).Name }))
 *
 * The code names its components, never a `default`, so the plain `lazy(() => import(…))` does not
 * fit it, and this is the shape it has. The run of the tests rewrites that shape so the load of
 * the module passes through a tracker, and the guard of the product holds every `lazy(` to it:
 * a component written another way would load unseen.
 *
 * The three parts that matter are the groups: what comes before the load, the load itself and
 * what comes after it. A schema's `z.lazy(` is another function with the same name; the dot
 * before it keeps it out, unless what stands before the dot is react itself.
 */

/** The name the rewritten code imports the tracker by; the config of the runner resolves it. */
export const LAZY_LOADS = 'mandor:lazy-loads';

const START = String.raw`(?<![\w.$])lazy\(`;

const FORM = new RegExp(
    String.raw`(?<head>${START}\s*async\s*\(\)\s*=>\s*\(\{\s*default:\s*\(await\s+)` +
        String.raw`(?<load>import\((?<quote>['"])[^'"\n]+\k<quote>\))` +
        String.raw`(?<tail>\)\.\w+,?\s*\}\)\s*\))`,
    'gu',
);

/** Every call of `lazy`, with the type of its props or without it. */
const ANY = /(?<![\w.$])lazy\s*[(<]/gu;

/** The names `react` is imported under as a whole, a `React.lazy(` goes through one of them. */
const REACT_WHOLE =
    /import\s+(?:\*\s+as\s+)?(?<name>[\w$]+)\s*(?:,\s*\{[^}]*\}\s*)?from\s*['"]react['"]/gu;

/** `lazy` imported under another name: its calls carry a name the form does not know. */
const LAZY_RENAMED = /import\s*\{[^}]*\blazy\s+as\s+[\w$]+[^}]*\}\s*from\s*['"]react['"]/gu;

/** The code with the load of every `lazy` component followed, or `null` when it holds none. */
export function trackLazyForm(code) {
    let followed = 0;
    const tracked = code.replace(FORM, (...match) => {
        const { head, load, tail } = match.at(-1);

        followed += 1;

        return `${head}trackLazyLoad(${load})${tail}`;
    });

    // On the first line, so every line of the source stays where it was.
    return followed === 0 ? null : `import { trackLazyLoad } from '${LAZY_LOADS}';${tracked}`;
}

/** The 1-based line of a position in the code. */
function lineOf(code, position) {
    return code.slice(0, position).split('\n').length;
}

/** A name as a pattern that matches those letters and nothing else. */
function literal(name) {
    return name.replace(/[$]/gu, '\\$&');
}

/** The calls of `lazy` through the name react was imported under as a whole. */
function throughReact(code) {
    return [...code.matchAll(REACT_WHOLE)].flatMap((one) => [
        ...code.matchAll(
            new RegExp(String.raw`(?<![\w.$])${literal(one.groups.name)}\.lazy\s*[(<]`, 'gu'),
        ),
    ]);
}

/**
 * The lines of the loads apart that are not written in the form `trackLazyForm` follows: a
 * `lazy(` in another shape, one that names the type of its props, one through the whole of react,
 * and an import of `lazy` under another name, whose calls the form could not tell from any other.
 */
export function unrecognizedLazy(code) {
    const followed = new Set([...code.matchAll(FORM)].map((one) => one.index));
    const loose = [...code.matchAll(ANY)].filter((one) => !followed.has(one.index));

    return [...loose, ...throughReact(code), ...code.matchAll(LAZY_RENAMED)]
        .map((one) => lineOf(code, one.index))
        .toSorted((a, b) => a - b);
}
