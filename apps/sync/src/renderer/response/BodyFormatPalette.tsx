import { useMessages } from '@mandor/i18n';
import type { IconName } from '@mandor/icons';
import { EditorRailPalette } from '@mandor/ui';

import { BYTE_FORMATS, TEXT_FORMATS, type BodyFormat } from './lib/body-formats.js';

type BodyFormatPaletteProps = {
    onChange: (format: BodyFormat) => void;
    value: BodyFormat;
};

const LABEL_OF_FORMAT = {
    base64: 'formatBase64',
    hex: 'viewHex',
    html: 'formatHtml',
    javascript: 'formatJavascript',
    json: 'formatJson',
    markdown: 'formatMarkdown',
    raw: 'viewRaw',
    xml: 'formatXml',
} as const satisfies Record<BodyFormat, string>;

const ICON_OF_FORMAT = {
    base64: 'binary',
    hex: 'binary',
    html: 'code',
    javascript: 'file-code',
    json: 'json',
    markdown: 'markdown',
    raw: 'text',
    xml: 'code',
} as const satisfies Record<BodyFormat, IconName>;

/** The lists of the palette, one after another: what the body is, then what it is made of. */
const GROUPS = [
    ['bodyFormatLanguages', TEXT_FORMATS],
    ['bodyFormatBytes', BYTE_FORMATS],
] as const;

/**
 * The format the body is read in: a button of the rail that shows the one chosen, opening the list
 * beside it. The languages come first and the ways of reading it as it came after them, so the
 * first choice is always what the body is and the second what it is made of.
 */
export function BodyFormatPalette({ onChange, value }: BodyFormatPaletteProps) {
    const labels = useMessages('requests');

    return (
        <EditorRailPalette
            detail={labels(LABEL_OF_FORMAT[value])}
            groups={GROUPS.map(([key, formats]) => ({
                label: labels(key),
                options: formats.map((format) => ({
                    icon: ICON_OF_FORMAT[format],
                    label: labels(LABEL_OF_FORMAT[format]),
                    value: format,
                })),
            }))}
            icon={ICON_OF_FORMAT[value]}
            label={labels('bodyFormat')}
            onValueChange={(next) => {
                const format = [...TEXT_FORMATS, ...BYTE_FORMATS].find((each) => each === next);

                if (format !== undefined) {
                    onChange(format);
                }
            }}
            value={value}
        />
    );
}
