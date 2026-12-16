// The frames of the window always run on the real clock. jsdom draws its frames, the fixes of its
// focus and the answers of its media queries in one update, on a timeout it starts the moment one
// of them is asked for, and starts no other until that one fires: the timeout is started with the
// `setTimeout` of the global scope at that moment. A test with fake timers that asks for one (every
// change of the document while something has the focus does) leaves jsdom holding a timeout of the
// fake clock, which never fires once the test gives the clock back: no frame comes again in that
// worker, and every file after it that waits for one hangs. So each way into the scheduler of the
// window starts its timeout on the real clock.
//
// The files of a worker share one window, so its scheduler is wrapped once per worker.
type Scheduler = Record<(typeof WAYS_IN)[number], (...args: unknown[]) => void>;

type Clock = { setTimeout: typeof setTimeout; clearTimeout: typeof clearTimeout };

const WAYS_IN = ['requestFrame', 'requestStyleUpdate', 'cancelFrame'] as const;
const WRAPPED = Symbol.for('mandor.frames.real-clock');

function onRealClock<Args extends unknown[], Result>(
    real: Clock,
    call: (...args: Args) => Result,
): (...args: Args) => Result {
    return (...args) => {
        const now: Clock = {
            setTimeout: globalThis.setTimeout,
            clearTimeout: globalThis.clearTimeout,
        };

        globalThis.setTimeout = real.setTimeout;
        globalThis.clearTimeout = real.clearTimeout;

        try {
            return call(...args);
        } finally {
            globalThis.setTimeout = now.setTimeout;
            globalThis.clearTimeout = now.clearTimeout;
        }
    };
}

/** What draws the frames of the window, which jsdom keeps to itself: it may move in any release. */
function schedulerOfTheWindow(): Scheduler {
    const { _renderingScheduler: scheduler }: { _renderingScheduler?: Scheduler } & Window = window;

    if (scheduler === undefined || WAYS_IN.some((way) => typeof scheduler[way] !== 'function')) {
        throw new Error(
            'jsdom draws its frames another way: tools/vitest/frames.ts has to put that way on the real clock.',
        );
    }

    return scheduler;
}

function wrapFrames(): void {
    const scheduler = schedulerOfTheWindow();

    if (Reflect.get(scheduler, WRAPPED) === true) {
        return;
    }

    const real: Clock = {
        setTimeout: globalThis.setTimeout,
        clearTimeout: globalThis.clearTimeout,
    };

    for (const way of WAYS_IN) {
        scheduler[way] = onRealClock(real, scheduler[way].bind(scheduler));
    }

    Reflect.set(scheduler, WRAPPED, true);
}

wrapFrames();
