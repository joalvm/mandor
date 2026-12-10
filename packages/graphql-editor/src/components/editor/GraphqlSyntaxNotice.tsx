import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';

/**
 * The syntax error of the query, said in a line while the editors keep working: a query is broken
 * most of the time it is being written. An empty query has nothing to say yet.
 */
export function GraphqlSyntaxNotice() {
    const { block, parsed } = useGraphqlEditor();

    if (parsed.ok || block.query.trim() === '') {
        return null;
    }

    return (
        <span className="truncate text-xs text-text-secondary" data-part="graphql-syntax">
            {parsed.message}
        </span>
    );
}
