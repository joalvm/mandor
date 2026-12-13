import type { ArgumentDocs, TypeDocsField } from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';

import { DocsDeprecated } from './DocsDeprecated.js';
import { DocsDeprecationNote } from './DocsDeprecationNote.js';
import { DocsHeading } from './DocsHeading.js';
import { DocsEntryList } from './DocsEntryList.js';
import { DocsText } from './DocsText.js';
import { DocsTitle } from './DocsTitle.js';
import { DocsTyped } from './DocsTyped.js';
import { TypeLink } from './TypeLink.js';

type FieldDocsViewProps = { field: TypeDocsField };

/**
 * The page of one field, as GraphiQL draws it: its name, what it says of itself and whether it
 * is still to be used, the type it gives, and its arguments — `name: Type = default` — with the
 * ones it no longer recommends behind a button.
 */
export function FieldDocsView({ field }: FieldDocsViewProps) {
    const labels = useMessages('graphql');
    const args = field.args.filter(({ deprecation }) => deprecation === undefined);
    const oldArgs = field.args.filter(({ deprecation }) => deprecation !== undefined);

    return (
        <div
            className="flex min-h-0 flex-1 flex-col gap-gap-section overflow-y-auto px-pad-panel pt-gap-control pb-pad-panel"
            data-part="field-docs"
        >
            <DocsTitle kind={labels('docsField')}>{field.name}</DocsTitle>
            <DocsText value={field.description} />
            <DocsDeprecationNote reason={field.deprecation} />
            <section
                aria-label={labels('docsType')}
                className="flex flex-col gap-gap-control"
                data-part="docs-field-type"
            >
                <DocsHeading>{labels('docsType')}</DocsHeading>
                <span className="font-mono text-xs">
                    <TypeLink label={field.typeLabel} />
                </span>
            </section>
            <DocsEntryList count={args.length} title={labels('docsArguments')}>
                {args.map((argument) => (
                    <DocsArgumentItem argument={argument} key={argument.name} />
                ))}
            </DocsEntryList>
            <DocsDeprecated
                count={oldArgs.length}
                show={labels('docsShowDeprecatedArguments')}
                title={labels('docsDeprecatedArguments')}
            >
                {oldArgs.map((argument) => (
                    <DocsArgumentItem argument={argument} key={argument.name} />
                ))}
            </DocsDeprecated>
        </div>
    );
}

function DocsArgumentItem({ argument }: { argument: ArgumentDocs }) {
    return (
        <li className="flex min-w-0 flex-col gap-gap-tight" data-part="docs-argument">
            <span className="flex min-w-0 flex-wrap items-baseline gap-gap-tight">
                <DocsTyped typeLabel={argument.typeLabel}>
                    <span className="text-text-iris">{argument.name}</span>
                </DocsTyped>
                <DocsDefault value={argument.defaultValue} />
            </span>
            <DocsText value={argument.description} />
            <DocsDeprecationNote reason={argument.deprecation} />
        </li>
    );
}

function DocsDefault({ value }: { value: string | undefined }) {
    const labels = useMessages('graphql');

    if (value === undefined) {
        return null;
    }

    return (
        <span className="font-mono text-xs text-text-secondary" data-part="docs-default">
            {labels('docsDefault', { value })}
        </span>
    );
}
