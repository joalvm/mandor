import { useEffect, useState } from 'react';

/**
 * The value once it has stood still for the wait: a search over a schema of thousands of types
 * runs when the typing pauses, not at every key, the way GraphiQL waits before it searches.
 */
export function useSettled<T>(value: T, wait: number): T {
    const [settled, setSettled] = useState(value);

    useEffect(() => {
        const timer = setTimeout(() => {
            setSettled(value);
        }, wait);

        return () => {
            clearTimeout(timer);
        };
    }, [value, wait]);

    return settled;
}
