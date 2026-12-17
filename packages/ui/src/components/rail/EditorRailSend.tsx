import { SendFilledIcon } from '@mandor/icons';
import { Toolbar } from 'radix-ui';
import { useState } from 'react';

import { EditorRailTip } from './EditorRailTip.js';

type EditorRailSendProps = {
    label: string;
    onClick: () => void;
    /** The keys that send from the editor, said in the tooltip and never in the name. */
    shortcut?: string | undefined;
};

/**
 * The one button of a rail that wears the accent: it sends what the editor holds. The plane flies
 * off and comes back in on a click and moves for nothing else, so sending with the keys, which
 * does not click, stays still.
 */
export function EditorRailSend({ label, onClick, shortcut }: EditorRailSendProps) {
    // How many times the button was clicked. The icon is keyed by it: a new key remounts the span
    // and the flight starts over, with no timer to clean up.
    const [clicks, setClicks] = useState(0);

    return (
        <EditorRailTip label={label} shortcut={shortcut}>
            <Toolbar.Button asChild>
                <button
                    aria-label={label}
                    data-focus-frame=""
                    data-part="editor-rail-send"
                    data-variant="primary"
                    onClick={() => {
                        setClicks((count) => count + 1);
                        onClick();
                    }}
                    type="button"
                >
                    <span
                        data-flying={clicks > 0 ? '' : undefined}
                        data-part="editor-rail-send-icon"
                        key={clicks}
                    >
                        <SendFilledIcon />
                    </span>
                </button>
            </Toolbar.Button>
        </EditorRailTip>
    );
}
