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
});
