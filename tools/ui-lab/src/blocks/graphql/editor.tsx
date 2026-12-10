import {
    GraphqlDocsHalf,
    GraphqlDocsSplit,
    GraphqlEditor,
    GraphqlEditorEnd,
    GraphqlEditorHeader,
    GraphqlQueryEditors,
    GraphqlSchemaStatus,
    GraphqlSyntaxNotice,
    OperationSelect,
    SchemaDocs,
    SchemaDocsToggle,
} from '@mandor/graphql-editor';
import { MessagesProvider } from '@mandor/i18n';
import { graphqlSchemaCacheSchema, type GraphqlBlock } from '@mandor/schema';
import { SplitHalf } from '@mandor/ui';
import { buildSchema, introspectionFromSchema } from 'graphql';
import { useState, type ReactNode } from 'react';

const SAGA = `
"""A character of the saga."""
interface Character { id: ID! name: String friends: [Character] }

type Human implements Character {
    id: ID!
    name: String
    friends: [Character]
    """Height in the unit asked for."""
    height(unit: Unit = METER): Float
}

type Droid implements Character { id: ID! name: String friends: [Character] primaryFunction: String }

enum Unit { METER FOOT }

enum Episode {
    """The first one."""
    NEWHOPE
    EMPIRE
    JEDI @deprecated(reason: "Use EMPIRE.")
}

union SearchResult = Human | Droid

type Query {
    """The hero of an episode."""
    hero(episode: Episode): Character
    search(text: String!): [SearchResult!]!
    version: String @deprecated(reason: "Read the headers.")
}

type Mutation { rename(id: ID!, name: String!): Character }
`;

const FACTS = {
    cache: graphqlSchemaCacheSchema.parse({
        fetchedAt: '2026-12-09T10:00:00.000Z',
        introspection: introspectionFromSchema(buildSchema(SAGA)),
    }),
    error: null,
    loading: false,
};

const NO_VARIABLES = { variablesOf: () => [] };

/**
 * El body GraphQL de Request, tal como lo pinta la pestaña: la documentación a la izquierda,
 * abierta desde la cabecera, y la query y las variables a la derecha.
 */
export function GraphqlEditorDemo(): ReactNode {
    const [block, setBlock] = useState<GraphqlBlock>({
        query: 'query Hero {\n  hero(episode: EMPIRE) {\n    name\n  }\n}\n',
        variables: '',
    });

    return (
        <MessagesProvider preferences={{ language: 'en' }}>
            <div className="flex h-120 flex-col" data-part="lab-graphql-demo">
                <GraphqlEditor
                    block={block}
                    modelKey="lab"
                    onChange={setBlock}
                    schema={{ facts: FACTS, refresh: () => undefined }}
                >
                    <GraphqlEditorHeader>
                        <OperationSelect />
                        <GraphqlEditorEnd>
                            <GraphqlSchemaStatus />
                            <SchemaDocsToggle />
                        </GraphqlEditorEnd>
                    </GraphqlEditorHeader>
                    <GraphqlSyntaxNotice />
                    <GraphqlDocsSplit>
                        <GraphqlDocsHalf>
                            <SchemaDocs />
                        </GraphqlDocsHalf>
                        <SplitHalf>
                            <GraphqlQueryEditors variables={NO_VARIABLES} />
                        </SplitHalf>
                    </GraphqlDocsSplit>
                </GraphqlEditor>
            </div>
        </MessagesProvider>
    );
}
