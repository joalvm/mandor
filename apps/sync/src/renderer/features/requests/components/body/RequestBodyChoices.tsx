import { useMessages } from '@mandor/i18n';
import type { RequestBodyType } from '@mandor/schema';
import { EditorRailChoice, EditorRailChoices } from '@mandor/ui';

import { BODY_TYPE_GROUPS, BODY_TYPE_ICONS, BODY_TYPE_KEYS } from './body-kinds.js';

type RequestBodyChoicesProps = {
    onChoose: (type: RequestBodyType) => void;
};

/** Every kind a body can take, in the order of the picker; «none» is what these cards leave. */
const CHOICES = BODY_TYPE_GROUPS.flatMap((group) => group.types).filter((type) => type !== 'none');

/**
 * What a request without a body shows in its place: one card for each kind the body can take, so
 * the first thing a person does here is choose what they are about to send. Choosing a card makes
 * the body of that kind, and the editor of that kind takes the whole panel.
 */
export function RequestBodyChoices({ onChoose }: RequestBodyChoicesProps) {
    const labels = useMessages('requests');

    return (
        <EditorRailChoices label={labels('bodyType')}>
            {CHOICES.map((type) => (
                <EditorRailChoice
                    icon={BODY_TYPE_ICONS[type]}
                    key={type}
                    label={labels(BODY_TYPE_KEYS[type])}
                    onClick={() => {
                        onChoose(type);
                    }}
                />
            ))}
        </EditorRailChoices>
    );
}
