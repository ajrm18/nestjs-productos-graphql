import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { configurarApp } from './../src/configurar-app.js';

const LISTA = [
  { id: 3, nombre: 'Teclado mecanico RGB', precio: 55, categoria: 'electronica' },
  { id: 4, nombre: 'Mouse inalambrico', precio: 19.5, categoria: null },
];

/** API REST simulada: lista, id 3 y 4 existen; 999 da 404; 500 da error del servidor. */
const llamadas: string[] = [];
const httpFalso = {
  get: (url: string) => {
    llamadas.push(url);
    const id = /\/productos\/(\d+)$/.exec(url)?.[1];
    if (!id) return of({ data: LISTA });
    if (id === '500') return throwError(() => Object.assign(new Error('fallo'), { response: { status: 500 } }));
    const producto = LISTA.find((p) => String(p.id) === id);
    return producto
      ? of({ data: producto })
      : throwError(() => Object.assign(new Error('no existe'), { response: { status: 404 } }));
  },
};

describe('Servidor GraphQL (e2e, API REST simulada)', () => {
  let app: INestApplication<App>;

  const gql = (query: string, variables?: Record<string, unknown>) =>
    request(app.getHttpServer()).post('/graphql').send({ query, variables });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(httpFalso)
      .compile();
    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET / ya no es el "Hello World!" de la plantilla (P5-10)', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(404);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET /health -> 200 (P5-08)', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', servicio: 'nestjs-productos-graphql' });
  });

  it('productos devuelve la lista', async () => {
    const res = await gql('{ productos { id nombre precio } }').expect(200);
    expect(res.body.data.productos).toEqual(LISTA.map(({ id, nombre, precio }) => ({ id, nombre, precio })));
  });

  it('la consulta del BFF de la P9 sigue funcionando (productoPorId + productosBaratos)', async () => {
    const res = await gql(
      `query ProductoCompleto($id: Int!, $precioMaximo: Float!) {
        productoPorId(id: $id) { id nombre precio }
        productosBaratos(precioMaximo: $precioMaximo) { id nombre precio }
      }`,
      { id: 3, precioMaximo: 55 },
    ).expect(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.productoPorId).toEqual({ id: 3, nombre: 'Teclado mecanico RGB', precio: 55 });
    expect(res.body.data.productosBaratos).toHaveLength(2);
  });

  it('productoPorId inexistente -> null sin errores (P5-01)', async () => {
    const res = await gql('{ productoPorId(id: 999) { id } }').expect(200);
    expect(res.body).toEqual({ data: { productoPorId: null } });
  });

  it('error 500 de la API REST -> UPSTREAM_ERROR sin pila (P5-01)', async () => {
    const res = await gql('{ productoPorId(id: 500) { id } }').expect(200);
    expect(res.body.errors[0].extensions.code).toBe('UPSTREAM_ERROR');
    expect(JSON.stringify(res.body)).not.toMatch(/stacktrace|node_modules|at /);
  });

  it('argumentos invalidos -> BAD_USER_INPUT (P5-07)', async () => {
    const res = await gql('{ productosBaratos(precioMaximo: 0) { id } }').expect(200);
    expect(res.body.errors[0].extensions.code).toBe('BAD_USER_INPUT');
  });

  it('6 alias -> rechazada antes de llamar a la API REST (P5-03)', async () => {
    const antes = llamadas.length;
    const alias = Array.from({ length: 6 }, (_, i) => `a${i}: productos { id }`).join(' ');
    const res = await gql(`{ ${alias} }`).expect(400);
    // Apollo informa los errores de validacion con GRAPHQL_VALIDATION_FAILED.
    expect(res.body.errors[0].extensions.code).toBe('GRAPHQL_VALIDATION_FAILED');
    expect(res.body.errors[0].message).toBe('La consulta pide 6 campos raiz; el maximo es 5');
    expect(llamadas.length).toBe(antes);
  });

  it('5 alias en una consulta -> una sola llamada a la lista (P5-03)', async () => {
    await new Promise((r) => setTimeout(r, 5100)); // vence la ventana de 5 s de la cache
    const antes = llamadas.length;
    const alias = Array.from({ length: 5 }, (_, i) => `a${i}: productos { id }`).join(' ');
    await gql(`{ ${alias} }`).expect(200);
    expect(llamadas.length - antes).toBe(1);
  }, 15000);

  it('sin GRAPHQL_PLAYGROUND la introspeccion esta apagada (P5-04)', async () => {
    const res = await gql('{ __schema { types { name } } }').expect(400);
    expect(res.body.errors[0].message).toMatch(/introspection/i);
  });
});
