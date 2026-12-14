/**
 * What a test server counts of the sockets one client holds: how many are alive now, how many
 * were ever alive at once, and how many it accepted. A socket the server cut is no longer alive
 * from that moment, so a client that dials again before the old one finished closing does not
 * hold two; one that dials again with the old one untouched does.
 */
export type SocketTally = {
    /** A socket the server accepted. */
    enter: (socket: object) => void;
    /** A socket the server cut or the client left. Telling it twice counts once. */
    leave: (socket: object) => void;
    live: () => number;
    peakLive: () => number;
    accepted: () => number;
};

export function socketTally(): SocketTally {
    const ended = new WeakSet<object>();
    let live = 0;
    let peak = 0;
    let accepted = 0;

    return {
        enter: () => {
            accepted += 1;
            live += 1;
            peak = Math.max(peak, live);
        },
        leave: (socket) => {
            if (ended.has(socket)) {
                return;
            }

            ended.add(socket);
            live -= 1;
        },
        live: () => live,
        peakLive: () => peak,
        accepted: () => accepted,
    };
}
