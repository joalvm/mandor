import { useMessages } from '@mandor/i18n';
import { Select } from '@mandor/ui';

import { useGraphqlEditor } from '../../hooks/useGraphqlEditor.js';

/**
 * Which operation of the document runs. It is there only when there is a choice: with one
 * operation the server needs no name, and a query that does not parse offers none. A
 * subscription is listed and cannot be picked, because Request does not send it.
 */
export function OperationSelect() {
    const labels = useMessages('graphql');
    const { block, parsed, onChange } = useGraphqlEditor();
    const operations = parsed.ok ? parsed.operations : [];
    const named = operations.flatMap(({ kind, name }) => (name === null ? [] : [{ kind, name }]));

    if (named.length < 2) {
        return null;
    }

    return (
        <Select
            className="w-56 shrink-0 self-start"
            label={labels('operation')}
            onValueChange={(operationName) => {
                onChange({ ...block, operationName });
            }}
            options={named.map(({ kind, name }) => {
                const subscription = kind === 'subscription';

                return {
                    disabled: subscription,
                    label: subscription ? labels('subscription', { name }) : name,
                    value: name,
                };
            })}
            placeholder={labels('operationPick')}
            value={block.operationName ?? ''}
        />
    );
}
