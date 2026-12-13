import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';
import { namedTypeOf } from '../../lib/named-type-of.js';
import { DocsLink } from './DocsLink.js';

type TypeLinkProps = {
    /** The type as GraphQL writes it, `[Episode!]!`: shown whole, and opens `Episode`. */
    label: string;
};

/** A type named on a page of the documentation: one press opens its own page. */
export function TypeLink({ label }: TypeLinkProps) {
    const { docs } = useGraphqlEditor();

    return (
        <DocsLink
            onOpen={() => {
                docs.showType(namedTypeOf(label));
            }}
            tone="type"
        >
            {label}
        </DocsLink>
    );
}
