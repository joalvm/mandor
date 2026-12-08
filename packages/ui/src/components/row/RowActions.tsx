import type { PropsWithChildren } from 'react';

/**
 * What can be done to a row, laid over the end of its name instead of beside it, the way the
 * close of a tab lies over the end of its title: the row spends its whole width on the name, and
 * nothing is kept for buttons nobody sees. It comes out on the row the pointer or the keyboard is
 * on, and stays while a menu it opened is open; the stylesheet fades the end of the name into the
 * fill of the row under it.
 */
export function RowActions({ children }: PropsWithChildren) {
    return (
        // Its display lives in the stylesheet, which drops it while the row's name is typed: a
        // display utility here would sit in a later layer and keep it shown.
        <span className="absolute inset-y-0 end-0 items-center" data-part="row-actions">
            {children}
        </span>
    );
}
