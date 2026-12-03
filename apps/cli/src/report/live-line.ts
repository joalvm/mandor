import type { Output } from '../cli/cli-io.js';

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

/** How often the spinner turns: fast enough to read as motion, slow enough to cost nothing. */
const FRAME_MS = 80;

/** Back to the start of the line, and the line erased. */
const ERASE = '\r\u001B[2K';

/** The spinner, the space after it and one column spare: what a line leaves its text. */
const SPINNER_WIDTH = 3;

/** Cuts by what a person reads as one character: an emoji or an accent is never split. */
const GRAPHEMES = new Intl.Segmenter();

/** Cuts a line to what the terminal holds: a line that wraps cannot be erased in place. */
function fitted(text: string, columns: number): string {
    const room = Math.max(columns - SPINNER_WIDTH, 1);
    const characters = Array.from(GRAPHEMES.segment(text), ({ segment }) => segment);

    if (characters.length <= room) {
        return text;
    }

    return `${characters.slice(0, room - 1).join('')}…`;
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
        this.output.write(ERASE);
    }

    dispose(): void {
        this.clear();
    }

    private draw(): void {
        const frame = this.output.paint('cyan', FRAMES[this.frame] ?? '');

        this.output.write(`${ERASE}${frame} ${fitted(this.text, this.output.columns())}`);
    }
}
