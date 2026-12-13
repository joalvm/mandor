import { useMessages } from '@mandor/i18n';

type DocsDeprecationNoteProps = { reason: string | undefined };

/** Why a field, an argument or a value should no longer be used; nothing while it still should. */
export function DocsDeprecationNote({ reason }: DocsDeprecationNoteProps) {
    const labels = useMessages('graphql');

    if (reason === undefined) {
        return null;
    }

    return (
        <span className="text-xs text-text-warning" data-part="docs-deprecation">
            {labels('deprecated', { reason })}
        </span>
    );
}
