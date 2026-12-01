import { of, throwError } from 'rxjs';
import { GraphQLError } from 'graphql';
import type { HttpService } from '@nestjs/axios';
import { ProductosResolver } from './productos.resolver.js';

const LISTA = [
  { id: 3, nombre: 'Teclado', precio: 55 },
  { id: 4, nombre: 'Mouse', precio: 19.5 },
];

function resolverCon(get: (url: string) => unknown): ProductosResolver {
  return new ProductosResolver({ get } as unknown as HttpService);
}

const respuesta = (data: unknown) => of({ data });
const fallo = (status?: number, code?: string) =>
  throwError(() => Object.assign(new Error('fallo'), { code, response: status ? { status } : undefined }));

describe('ProductosResolver', () => {
  it('productos devuelve la lista de la API REST', async () => {
    await expect(resolverCon(() => respuesta(LISTA)).productos()).resolves.toEqual(LISTA);
  });

  it('productoPorId con 404 devuelve null (P5-01)', async () => {
    await expect(resolverCon(() => fallo(404)).productoPorId(999)).resolves.toBeNull();
  });

  it('un 500 de la API se convierte en UPSTREAM_ERROR sin detalles internos (P5-01)', async () => {
    const promesa = resolverCon(() => fallo(500)).productoPorId(3);
    await expect(promesa).rejects.toBeInstanceOf(GraphQLError);
    await expect(promesa).rejects.toMatchObject({
      message: 'La API de productos no respondio correctamente',
      extensions: { code: 'UPSTREAM_ERROR' },
    });
  });

  it('un error de red tambien es UPSTREAM_ERROR', async () => {
    await expect(resolverCon(() => fallo(undefined, 'ECONNREFUSED')).productos()).rejects.toMatchObject({
      extensions: { code: 'UPSTREAM_ERROR' },
    });
  });

  it('varios alias en la misma consulta hacen una sola llamada REST (P5-03)', async () => {
    let llamadas = 0;
    const resolver = resolverCon(() => {
      llamadas += 1;
      return respuesta(LISTA);
    });
    await Promise.all([resolver.productos(), resolver.productos(), resolver.productosBaratos(100)]);
    expect(llamadas).toBe(1);
  });

  it('productosBaratos filtra por precio maximo', async () => {
    await expect(resolverCon(() => respuesta(LISTA)).productosBaratos(20)).resolves.toEqual([LISTA[1]]);
  });

  it.each([0, -1])('productoPorId(%i) -> BAD_USER_INPUT sin llamar a la API (P5-07)', async (id) => {
    let llamadas = 0;
    const resolver = resolverCon(() => {
      llamadas += 1;
      return respuesta(LISTA[0]);
    });
    await expect(resolver.productoPorId(id)).rejects.toMatchObject({ extensions: { code: 'BAD_USER_INPUT' } });
    expect(llamadas).toBe(0);
  });

  it.each([0, -5])('productosBaratos(%d) -> BAD_USER_INPUT (P5-07)', async (precio) => {
    await expect(resolverCon(() => respuesta(LISTA)).productosBaratos(precio)).rejects.toMatchObject({
      extensions: { code: 'BAD_USER_INPUT' },
    });
  });

  it.each([[{ error: 'html' }], [[{ id: 'x', nombre: 1 }]], ['<html>']])(
    'una lista con forma inesperada -> UPSTREAM_ERROR (P5-12)',
    async (datos) => {
      await expect(resolverCon(() => respuesta(datos)).productos()).rejects.toMatchObject({
        extensions: { code: 'UPSTREAM_ERROR' },
      });
    },
  );

  it('un producto con forma inesperada -> UPSTREAM_ERROR (P5-12)', async () => {
    await expect(resolverCon(() => respuesta({ id: 3 })).productoPorId(3)).rejects.toMatchObject({
      extensions: { code: 'UPSTREAM_ERROR' },
    });
  });
});
