import { escapeHtml } from './page-source.mjs';

/** A code a language can be served under: `pt`, `pt-BR`, `zh-Hans`. */
const CODE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/u;

/** The ways a language is written, as the `dir` attribute names them. */
const DIRECTIONS = new Set(['ltr', 'rtl']);

/** A locale as Open Graph writes it: the language and its territory, `en_US` or `es_LA`. */
const LOCALE = /^[a-z]{2,3}_[A-Z]{2}$/u;

/** The tags of the head sit one level in from `<head>`, each on its own line. */
export const HEAD_BREAK = '\n        ';

/**
 * The languages of the site, in the order of `site/i18n.json`. The first one sits at the root and
 * stands for anyone whose language the site does not have; each other one has a folder of its own,
 * named by its code in lower case, and reaches the shared files one level up.
 */
export function languagesOf(words) {
    return Object.entries(words).map(([code, tree], position) => {
        if (!CODE.test(code)) {
            throw new Error(`site/i18n.json has a language with no valid code: ${code}.`);
        }

        if (!DIRECTIONS.has(tree.language?.dir)) {
            throw new Error(`site/i18n.json gives ${code} no direction: ltr or rtl.`);
        }

        if (!LOCALE.test(tree.language.locale)) {
            throw new Error(`site/i18n.json gives ${code} no locale, like en_US.`);
        }

        const first = position === 0;

        return {
            code,
            name: tree.language.name,
            dir: tree.language.dir,
            locale: tree.language.locale,
            folder: first ? '' : `${code.toLowerCase()}/`,
            root: first ? '' : '../',
        };
    });
}

/**
 * The address of the page in each language, the first one repeated as the default for anyone whose
 * language the site does not have. The head and the sitemap both say it this way.
 */
export function hreflangsOf(languages, urlFor) {
    return [
        ...languages.map((language) => ({ hreflang: language.code, href: urlFor(language) })),
        { hreflang: 'x-default', href: urlFor(languages[0]) },
    ];
}

/** The links of the head that name the page in every language, the first one as the default. */
export function alternatesOf(languages, urlFor) {
    return hreflangsOf(languages, urlFor)
        .map(
            ({ hreflang, href }) =>
                `<link rel="alternate" hreflang="${hreflang}" href="${escapeHtml(href)}" />`,
        )
        .join(HEAD_BREAK);
}

/** The tags of the head that name the locale of the page, and each other one it is also in. */
export function localesOf(languages, current) {
    const others = languages.filter((language) => language.code !== current.code);

    return [
        `<meta property="og:locale" content="${escapeHtml(current.locale)}" />`,
        ...others.map(
            ({ locale }) =>
                `<meta property="og:locale:alternate" content="${escapeHtml(locale)}" />`,
        ),
    ].join(HEAD_BREAK);
}

/** The entries of the language menu: the page in each language, the one on screen marked. */
export function switcherOf(languages, current, hrefFor) {
    const entries = languages.map((language) => {
        const mark = language.code === current.code ? ' aria-current="true"' : '';

        return `<li><a href="${escapeHtml(hrefFor(language))}" hreflang="${language.code}" lang="${language.code}" dir="${language.dir}"${mark}>${escapeHtml(language.name)}</a></li>`;
    });

    return entries.join('\n                    ');
}
