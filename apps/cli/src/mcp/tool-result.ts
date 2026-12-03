import type { CallToolResult } from '@modelcontextprotocol/server';

/**
 * What a tool answers: one JSON text, compact. An agent reads every character it is handed, and
 * the indentation of a pretty print would cost it more than the data.
 */
export function jsonResult(value: unknown): CallToolResult {
    return { content: [{ type: 'text', text: JSON.stringify(value) }] };
}
