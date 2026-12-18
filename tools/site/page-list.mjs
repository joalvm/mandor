import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

/** The pages of a folder: the names of its HTML files without the extension, in order. */
async function slugsOf(folder) {
    const names = await readdir(folder);

    return names
        .filter((name) => name.endsWith('.html'))
        .map((name) => name.slice(0, -'.html'.length))
        .sort();
}

/**
 * The pages every language has: those of the first one. A language with a page more or a page less
 * stops the build, so no switcher or alternate link ever leads to a page that is not there.
 */
export async function slugsOfAll(siteDir, languages) {
    const [first, ...others] = languages;
    const slugs = await slugsOf(join(siteDir, 'pages', first.code));

    for (const { code } of others) {
        const own = await slugsOf(join(siteDir, 'pages', code));

        if (own.join() !== slugs.join()) {
            throw new Error(
                `site/pages/${code}/ has not the pages of site/pages/${first.code}/: ${own.join(', ')}.`,
            );
        }
    }

    return slugs;
}
