import type { TypeDocs, TypeDocsField, TypeDocsValue, TypeKind } from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import { DocsDeprecated } from './DocsDeprecated.js';
import { DocsDeprecationNote } from './DocsDeprecationNote.js';
import { DocsLink } from './DocsLink.js';
import { DocsEntryList } from './DocsEntryList.js';
import { DocsText } from './DocsText.js';
import { DocsTitle } from './DocsTitle.js';
import { DocsTyped } from './DocsTyped.js';
import { TypeLink } from './TypeLink.js';

/** What GraphiQL calls the types a type can be: an interface has implementations. */
const POSSIBLE_TITLES: Readonly<Record<TypeKind, 'docsImplementations' | 'docsPossible'>> = {
    enum: 'docsPossible',
    input: 'docsPossible',
    interface: 'docsImplementations',
    object: 'docsPossible',
    scalar: 'docsPossible',
    union: 'docsPossible',
};

type TypeDocsViewProps = { docs: TypeDocs };

/**
 * The page of one type, as GraphiQL draws it: its kind and name, what it says of itself, the
 * interfaces it takes, its fields — `name: Type`, the name opening the page of the field and the
 * type its own — the values of an enum, and the types a union or an interface can be. What it no
 * longer recommends waits behind a button.
 */
export function TypeDocsView({ docs }: TypeDocsViewProps) {
    const labels = useMessages('graphql');
    const fields = docs.fields.filter(({ deprecation }) => deprecation === undefined);
    const oldFields = docs.fields.filter(({ deprecation }) => deprecation !== undefined);
    const values = docs.enumValues.filter(({ deprecation }) => deprecation === undefined);
    const oldValues = docs.enumValues.filter(({ deprecation }) => deprecation !== undefined);

    return (
        <div
            className="flex min-h-0 flex-1 flex-col gap-gap-section overflow-y-auto px-pad-panel pt-gap-control pb-pad-panel"
            data-part="type-docs"
        >
            <DocsTitle kind={labels(`kinds.${docs.kind}`)}>{docs.name}</DocsTitle>
            <DocsText value={docs.description} />
            <DocsEntryList count={docs.interfaces.length} title={labels('docsImplements')}>
                {docs.interfaces.map((name) => (
                    <li key={name}>
                        <TypeLink label={name} />
                    </li>
                ))}
            </DocsEntryList>
            <DocsEntryList count={fields.length} title={labels('docsFields')}>
                {fields.map((field) => (
                    <DocsFieldItem field={field} key={field.name} type={docs.name} />
                ))}
            </DocsEntryList>
            <DocsDeprecated
                count={oldFields.length}
                show={labels('docsShowDeprecatedFields')}
                title={labels('docsDeprecatedFields')}
            >
                {oldFields.map((field) => (
                    <DocsFieldItem field={field} key={field.name} type={docs.name} />
                ))}
            </DocsDeprecated>
            <DocsEntryList count={values.length} title={labels('docsValues')}>
                {values.map((value) => (
                    <DocsValueItem key={value.name} value={value} />
                ))}
            </DocsEntryList>
            <DocsDeprecated
                count={oldValues.length}
                show={labels('docsShowDeprecatedValues')}
                title={labels('docsDeprecatedValues')}
            >
                {oldValues.map((value) => (
                    <DocsValueItem key={value.name} value={value} />
                ))}
            </DocsDeprecated>
            <DocsEntryList
                count={docs.possibleTypes.length}
                title={labels(POSSIBLE_TITLES[docs.kind])}
            >
                {docs.possibleTypes.map((name) => (
                    <li key={name}>
                        <TypeLink label={name} />
                    </li>
                ))}
            </DocsEntryList>
        </div>
    );
}

type DocsFieldItemProps = { field: TypeDocsField; type: string };

function DocsFieldItem({ field, type }: DocsFieldItemProps) {
    const { docs } = useGraphqlEditor();

    return (
        <li className="flex min-w-0 flex-col gap-gap-tight" data-part="docs-field">
            <DocsTyped typeLabel={field.typeLabel}>
                <DocsLink
                    onOpen={() => {
                        docs.showField(type, field.name);
                    }}
                    tone="field"
                >
                    {field.name}
                </DocsLink>
            </DocsTyped>
            <DocsText value={field.description} />
            <DocsDeprecationNote reason={field.deprecation} />
        </li>
    );
}

function DocsValueItem({ value }: { value: TypeDocsValue }) {
    return (
        <li className="flex min-w-0 flex-col gap-gap-tight" data-part="docs-value">
            <span className="font-mono text-xs text-text-primary">{value.name}</span>
            <DocsText value={value.description} />
            <DocsDeprecationNote reason={value.deprecation} />
        </li>
    );
}
