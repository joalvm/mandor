import type { ToastRequest } from '@mandor/ui';

import { shellStore } from './shell-store.js';

/**
 * Keeps a notice in the centre. The window mounts it as the listener of its toasts, so every
 * notice can be read again after its toast is gone. The console is not the place for them: it
 * keeps what requests, tests and imports said, and a notice is already on the bell.
 */
export function recordNotice(request: ToastRequest): void {
    shellStore.getState().addNotice(request);
}
