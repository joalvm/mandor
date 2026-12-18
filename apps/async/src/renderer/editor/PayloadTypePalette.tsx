import type { IconName } from '@mandor/icons';
import { MESSAGE_PAYLOAD_TYPES, type MessagePayloadType } from '@mandor/schema';
import { EditorRailPalette } from '@mandor/ui';

const ICON_OF_TYPE = {
    binary: 'binary',
    json: 'json',
    text: 'text',
} as const satisfies Record<MessagePayloadType, IconName>;

type PayloadTypePaletteProps = {
    /** What the choice is called: the button, the tooltip and the list are named by it. */
    label: string;
    /** What each type is called, in the words of the panel that holds the palette. */
    names: Readonly<Record<MessagePayloadType, string>>;
    onValueChange: (payloadType: MessagePayloadType) => void;
    payloadType: MessagePayloadType;
};

/**
 * How the payload is read and sent: json, text or bytes. A button of the rail that shows the type
 * chosen and opens the list beside it. The panel that holds it names the types and decides what
 * the choice writes.
 */
export function PayloadTypePalette({
    label,
    names,
    onValueChange,
    payloadType,
}: PayloadTypePaletteProps) {
    return (
        <EditorRailPalette
            detail={names[payloadType]}
            groups={[
                {
                    label,
                    options: MESSAGE_PAYLOAD_TYPES.map((type) => ({
                        icon: ICON_OF_TYPE[type],
                        label: names[type],
                        value: type,
                    })),
                },
            ]}
            icon={ICON_OF_TYPE[payloadType]}
            label={label}
            onValueChange={(value) => {
                const next = MESSAGE_PAYLOAD_TYPES.find((type) => type === value);

                if (next !== undefined) {
                    onValueChange(next);
                }
            }}
            value={payloadType}
        />
    );
}
