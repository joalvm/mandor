/** The keys that end a text: macOS gives Home and End to the scroll, and the ends to the arrows. */
const ENDS =
    process.platform === 'darwin'
        ? { start: 'ArrowUp', end: 'ArrowDown' }
        : { start: 'Home', end: 'End' };

/** What a person presses in an editor to go to one end of its text, or to select up to it. */
export const CARET_KEYS = {
    toStart: `ControlOrMeta+${ENDS.start}`,
    toEnd: `ControlOrMeta+${ENDS.end}`,
    selectToEnd: `ControlOrMeta+Shift+${ENDS.end}`,
} as const;

/** What asks an editor for its suggestions: Control on every system, macOS included. */
export const SUGGEST_KEY = 'Control+Space';
