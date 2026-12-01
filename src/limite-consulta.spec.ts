import { buildSchema, parse, validate, specifiedRules } from 'graphql';
import { limiteDeConsulta, MAX_CAMPOS_RAIZ } from './limite-consulta.js';

const schema = buildSchema(`
  type Producto { id: Int! nombre: String! precio: Float! }
  type Query {
    productos: [Producto!]!
    productoPorId(id: Int!): Producto
    productosBaratos(precioMaximo: Float!): [Producto!]!
  }
`);

const errores = (consulta: string) =>
  validate(schema, parse(consulta), [...specifiedRules, limiteDeConsulta]).map((e) => e.message);

describe('limiteDeConsulta (P5-03)', () => {
  it('acepta la consulta del BFF (2 campos raiz)', () => {
    expect(
      errores(`query ($id: Int!, $p: Float!) {
        productoPorId(id: $id) { id nombre precio }
        productosBaratos(precioMaximo: $p) { id nombre precio }
      }`),
    ).toEqual([]);
  });

  it(`acepta ${MAX_CAMPOS_RAIZ} alias y rechaza ${MAX_CAMPOS_RAIZ + 1}`, () => {
    const alias = (n: number) => Array.from({ length: n }, (_, i) => `a${i}: productos { id }`).join(' ');
    expect(errores(`{ ${alias(MAX_CAMPOS_RAIZ)} }`)).toEqual([]);
    expect(errores(`{ ${alias(MAX_CAMPOS_RAIZ + 1)} }`)).toEqual([
      `La consulta pide ${MAX_CAMPOS_RAIZ + 1} campos raiz; el maximo es ${MAX_CAMPOS_RAIZ}`,
    ]);
  });

  it('cuenta tambien los alias escondidos en fragmentos', () => {
    const consulta = `
      { ...F ...F2 }
      fragment F on Query { a: productos { id } b: productos { id } c: productos { id } }
      fragment F2 on Query { d: productos { id } e: productos { id } f: productos { id } }
    `;
    expect(errores(consulta)).toHaveLength(1);
  });

  it('no cuenta __typename ni la introspeccion como campos', () => {
    expect(errores('{ __typename productos { id } }')).toEqual([]);
  });
});
