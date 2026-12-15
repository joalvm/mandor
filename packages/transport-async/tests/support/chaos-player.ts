import { WsClientError } from '../../src/client/ws-client-error.js';
import type { ChaosPeer, ChaosWire } from './chaos-wires.js';
import type { ManagerWatch } from './manager-watch.js';
import { waitFor } from './wait-for.js';

/** A message the client gave as sent. `exposed`: a cut reached the server before it heard it. */
type Offer = { id: string; exposed: boolean };

export type ChaosRun = {
    offered: Offer[];
    /** What the client refused to send: it said so, and wrote nothing. */
    refused: string[];
    /** How many times the server cut the sockets it held. */
    cuts: number;
};

export type ChaosPlayer = {
    run: ChaosRun;
    play(cuts: number): Promise<ChaosRun>;
    /** Gives one message to the connection; resolves once it left or was refused. */
    send(): Promise<void>;
    whenOpen(): Promise<void>;
};

type Move = 'cut' | 'send' | 'both';

const MOVES: readonly Move[] = ['cut', 'send', 'both'];

/** Lets the sockets of the process do a little work before the next move, a seeded number of times. */
async function breathe(random: () => number): Promise<void> {
    for (let turns = Math.floor(random() * 3); turns > 0; turns -= 1) {
        await new Promise<void>((resolve) => {
            setImmediate(resolve);
        });
    }
}

/**
 * Plays moves against a connection, in an order the seed decides: cut it from the server, send a
 * message, or both at once, in either order and with no turn of the loop between them. A cut waits
 * for the connection to be open, so each one lands on a live socket, and right after the one
 * before it reopened when the seed says so; a send never waits, so it meets a connection that is
 * up, down or about to find out it is.
 */
export function chaosPlayer(
    wire: ChaosWire,
    watch: ManagerWatch,
    peer: ChaosPeer,
    random: () => number,
): ChaosPlayer {
    const run: ChaosRun = { offered: [], refused: [], cuts: 0 };
    let cutAt: number | undefined;
    let sent = 0;

    /** A cut the connection has not noticed yet: no push since it says anything but `open`. */
    function unnoticed(): boolean {
        return (
            cutAt !== undefined && watch.states.slice(cutAt).every((push) => push.state === 'open')
        );
    }

    function cut(): void {
        for (const offer of run.offered) {
            offer.exposed ||= !peer.heard().includes(offer.id);
        }

        cutAt = watch.states.length;
        run.cuts += 1;
        peer.cut();
    }

    function send(): Promise<void> {
        sent += 1;

        const offer = { id: `m${String(sent)}`, exposed: unnoticed() };

        run.offered.push(offer);

        return wire.send(watch, offer.id).then(
            () => undefined,
            (error: unknown) => {
                // Only the named refusal of a connection that is not open counts as one.
                if (!(error instanceof WsClientError)) {
                    throw error;
                }

                run.offered.splice(run.offered.indexOf(offer), 1);
                run.refused.push(offer.id);
            },
        );
    }

    /** Open on a socket nobody cut: the last push still says `open` until a cut is noticed. */
    async function whenOpen(): Promise<void> {
        await waitFor(() => {
            if (unnoticed() || watch.states.at(-1)?.state !== 'open') {
                throw new Error(
                    `the connection is ${String(watch.states.at(-1)?.state)}, not open again`,
                );
            }
        });
    }

    async function cutThenSend(): Promise<void> {
        cut();
        await send();
    }

    async function sendThenCut(): Promise<void> {
        const sending = send();

        cut();
        await sending;
    }

    const moves: Record<Move, () => Promise<void>> = {
        cut: async () => {
            await whenOpen();
            cut();
        },
        send,
        both: async () => {
            await whenOpen();
            await (random() < 0.5 ? sendThenCut() : cutThenSend());
        },
    };

    async function play(cuts: number): Promise<ChaosRun> {
        while (run.cuts < cuts) {
            await moves[MOVES[Math.floor(random() * MOVES.length)] ?? 'send']();
            await breathe(random);
        }

        return run;
    }

    return { run, play, send, whenOpen };
}
