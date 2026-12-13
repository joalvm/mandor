import type { SchemaType } from '@mandor/graphql';
import { useMessages } from '@mandor/i18n';
import { Badge, ListRow, RowLabel, RowList, useRowWindow } from '@mandor/ui';
import { memo, useRef } from 'react';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import { DocsHeading } from './DocsHeading.js';

type DocsTypeListProps = { types: readonly SchemaType[] };

/**
 * «All schema types»: every type but the roots, each with the mark of its kind, one press from
 * its page. A schema of thousands of types draws only the rows in view, and the arrows, Home and
 * End still walk all of them.
 */
export function DocsTypeList({ types }: DocsTypeListProps) {
    const labels = useMessages('graphql');
    const scroller = useRef<HTMLDivElement>(null);
    const view = useRowWindow({
        count: types.length,
        keyOf: (index) => types[index]?.name ?? index,
        scroller: () => scroller.current,
    });

    return (
        <section
            aria-label={labels('docsAllTypes')}
            className="flex min-h-40 flex-1 flex-col gap-gap-control"
            data-part="docs-types"
        >
            <DocsHeading>
                {labels('docsAllTypes')}
                <Badge count>{types.length}</Badge>
            </DocsHeading>
            <div
                className="min-h-0 flex-1 overflow-y-auto"
                data-part="docs-types-scroller"
                ref={scroller}
            >
                <div data-part="docs-types-viewport" data-total-size={`${String(view.total)}px`}>
                    <RowList
                        count={types.length}
                        data-offset={`${String(view.drawn[0]?.start ?? 0)}px`}
                        data-part="docs-types-window"
                        label={labels('docsAllTypes')}
                        scrollTo={view.scrollTo}
                    >
                        {view.drawn.map(({ index, key }) => (
                            <DocsTypeRow key={key} type={types[index]} />
                        ))}
                    </RowList>
                </div>
            </div>
        </section>
    );
}

const DocsTypeRow = memo(function DocsTypeRow({ type }: { type: SchemaType | undefined }) {
    const labels = useMessages('graphql');
    const { docs } = useGraphqlEditor();

    if (type === undefined) {
        return null;
    }

    return (
        <ListRow
            onSelect={() => {
                docs.showType(type.name);
            }}
            selected={false}
        >
            <RowLabel className="font-mono text-xs text-text-warning">{type.name}</RowLabel>
            <Badge>{labels(`kinds.${type.kind}`)}</Badge>
        </ListRow>
    );
});
