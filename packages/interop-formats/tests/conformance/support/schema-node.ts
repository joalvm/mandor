import { z } from 'zod';

/** The part of a JSON Schema the guard reads: what `z.toJSONSchema` writes for the domain. */
export type SchemaNode = {
    type?: string | undefined;
    enum?: readonly unknown[] | undefined;
    const?: unknown;
    default?: unknown;
    required?: readonly string[] | undefined;
    properties?: Readonly<Record<string, SchemaNode>> | undefined;
    items?: SchemaNode | boolean | undefined;
    prefixItems?: readonly SchemaNode[] | undefined;
    additionalProperties?: SchemaNode | boolean | undefined;
    anyOf?: readonly SchemaNode[] | undefined;
    oneOf?: readonly SchemaNode[] | undefined;
    $ref?: string | undefined;
};

const nodeSchema: z.ZodType<SchemaNode> = z.lazy(() =>
    z.object({
        type: z.string().optional(),
        enum: z.array(z.unknown()).optional(),
        const: z.unknown().optional(),
        default: z.unknown().optional(),
        required: z.array(z.string()).optional(),
        properties: z.record(z.string(), nodeSchema).optional(),
        items: z.union([z.boolean(), nodeSchema]).optional(),
        prefixItems: z.array(nodeSchema).optional(),
        additionalProperties: z.union([z.boolean(), nodeSchema]).optional(),
        anyOf: z.array(nodeSchema).optional(),
        oneOf: z.array(nodeSchema).optional(),
        $ref: z.string().optional(),
    }),
);

const defsSchema = z.looseObject({ $defs: z.record(z.string(), nodeSchema).optional() });

/** A schema as the guard walks it: its root and the definitions a `$ref` names. */
type ParsedSchema = {
    root: SchemaNode;
    defs: Readonly<Record<string, SchemaNode>>;
};

/** What `z.toJSONSchema` wrote, as typed nodes. A shape the guard cannot read is an error. */
export function parseSchema(jsonSchema: unknown): ParsedSchema {
    return {
        root: nodeSchema.parse(jsonSchema),
        defs: defsSchema.parse(jsonSchema).$defs ?? {},
    };
}

/** The options of a union, `anyOf` or `oneOf`; undefined when the node is not one. */
export function optionsOf(node: SchemaNode): readonly SchemaNode[] | undefined {
    return node.anyOf ?? node.oneOf;
}
