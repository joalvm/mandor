/** The type and the operation a frame names; anything that is not a frame names nothing. */
export function frameOf(text: string): { type: string; id: string } {
    const parsed: unknown = JSON.parse(text);

    if (typeof parsed !== 'object' || parsed === null || !('type' in parsed)) {
        return { type: '', id: '' };
    }

    const id = 'id' in parsed && typeof parsed.id === 'string' ? parsed.id : '';

    return { type: String(parsed.type), id };
}
