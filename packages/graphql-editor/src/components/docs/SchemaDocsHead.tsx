import { useMessages } from '@mandor/i18n';
import { IconButton } from '@mandor/ui';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import type { DocsPage } from '../../lib/live-pages-of.js';
import { DocsTrailBar } from './DocsTrailBar.js';

type SchemaDocsHeadProps = { pages: readonly DocsPage[] };

/**
 * The top of the documentation: where the reader is, its name at the root, and the way to fold
 * it beside the editors.
 */
export function SchemaDocsHead({ pages }: SchemaDocsHeadProps) {
    const labels = useMessages('graphql');
    const { docs } = useGraphqlEditor();

    return (
        <div
            className="flex h-header shrink-0 items-center gap-gap-control pe-pad-control"
            data-part="schema-docs-head"
        >
            <DocsTrailBar pages={pages} />
            <DocsName shown={pages.length === 0} />
            <IconButton icon="chevron-left" label={labels('docsHide')} onClick={docs.toggle} />
        </div>
    );
}

/** At the root there is no way to show yet: the documentation is named instead. */
function DocsName({ shown }: { shown: boolean }) {
    const labels = useMessages('graphql');

    if (!shown) {
        return null;
    }

    return (
        <span className="min-w-0 flex-1 truncate px-pad-panel text-sm font-semibold text-text-primary">
            {labels('docs')}
        </span>
    );
}
