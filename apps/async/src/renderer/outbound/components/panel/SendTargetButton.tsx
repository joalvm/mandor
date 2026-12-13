import { Button } from '@mandor/ui';

import type { OutboundTarget } from '../../outbound-port.js';

type SendTargetButtonProps = {
    target: OutboundTarget;
    onPick: (target: OutboundTarget) => void;
};

/** One connection a frame or an operation can leave through: choosing it sends it there. */
export function SendTargetButton({ onPick, target }: SendTargetButtonProps) {
    return (
        <Button
            className="justify-start"
            data-part="send-target"
            onClick={() => {
                onPick(target);
            }}
            size="sm"
            variant="ghost"
        >
            {target.name}
        </Button>
    );
}
