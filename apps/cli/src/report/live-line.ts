import type { Output } from '../cli/cli-io.js';

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

/** How often the spinner turns: fast enough to read as motion, slow enough to cost nothing. */
const FRAME_MS = 80;

/** The spinner, the space after it and one column spare: what a line leaves its text. */
const SPINNER_WIDTH = 3;

/** Cuts by what a person reads as one character: an emoji or an accent is never split. */
const GRAPHEMES = new Intl.Segmenter();

/**
 * What a terminal draws two columns wide: CJK, kana and Hangul; their punctuation and fullwidth
 * forms; flags and emoji; and whatever asks to be drawn as an emoji (U+FE0F). A character taken
 * for wide that is not only cuts the line sooner.
 */
const WIDE = [
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u,
    /[\u3000-\u303F\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/u,
    /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u,
    /\uFE0F/u,
];

/** Breaks and tabs: the line drawn in place is one line, whatever a name holds. */
const BREAKS = /\s/gu;

function columnsOf(character: string): number {
    return WIDE.some((pattern) => pattern.test(character)) ? 2 : 1;
}

/** The characters from the start that fit in `room` columns. */
function fittingStart(characters: readonly string[], room: number): string {
    let used = 0;
    let end = 0;

    for (const character of characters) {
        used += columnsOf(character);

        if (used > room) {
            break;
        }

        end += 1;
    }

    return characters.slice(0, end).join('');
}

/** Cuts a line to the columns the terminal holds: a line that wraps cannot be erased in place. */
function fitted(text: string, columns: number): string {
    const room = Math.max(columns - SPINNER_WIDTH, 1);
    const flat = text.replace(BREAKS, ' ');
    const characters = Array.from(GRAPHEMES.segment(flat), ({ segment }) => segment);
    const width = characters.reduce((sum, character) => sum + columnsOf(character), 0);

    if (width <= room) {
        return flat;
    }

    return `${fittingStart(characters, room - 1)}…`;
}

/**
 * The one line a run redraws in place while a request is in flight: a turning spinner and what
 * it sends. Only on a live terminal; anywhere else it draws nothing, and a log keeps only the
 * lines that end.
 */
export class LiveLine {
    private text = '';
    private frame = 0;
    private timer: ReturnType<typeof setInterval> | undefined;

    constructor(private readonly output: Output) {}

    /** Shows `text` behind the spinner, in place of what the line showed before. */
    show(text: string): void {
        if (!this.output.live) {
            return;
        }

        this.text = text;
        this.draw();
        // Unref: a spinner never holds the process open once the run is done.
        this.timer ??= setInterval(() => {
            this.frame = (this.frame + 1) % FRAMES.length;
            this.draw();
        }, FRAME_MS).unref();
    }

    /** Erases the line and stops the spinner: what is written next starts on a clean line. */
    clear(): void {
        if (this.timer === undefined) {
            return;
        }

        clearInterval(this.timer);
        this.timer = undefined;
        this.output.erase();
    }

    dispose(): void {
        this.clear();
    }

    private draw(): void {
        const frame = this.output.paint('cyan', FRAMES[this.frame] ?? '');

        this.output.erase();
        this.output.write(`${frame} ${fitted(this.text, this.output.columns())}`);
    }
}
