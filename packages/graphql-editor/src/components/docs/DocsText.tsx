import { Markdown } from '@mandor/ui';

type DocsTextProps = { value: string | undefined };

/** What the schema says of a piece of itself, in markdown with raw HTML off; nothing when silent. */
export function DocsText({ value }: DocsTextProps) {
    if (value === undefined || value === '') {
        return null;
    }

    return (
        <div className="min-w-0" data-part="docs-text">
            <Markdown layout="note" value={value} />
        </div>
    );
}
