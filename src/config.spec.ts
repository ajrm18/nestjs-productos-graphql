import { playgroundActivo, API_REST_POR_DEFECTO, TIMEOUT_API_POR_DEFECTO_MS, timeoutApiMs, urlProductos } from './config.js';

describe('urlProductos (P9-03)', () => {
  const anterior = process.env.PRODUCTOS_API_URL;
  afterEach(() => {
    if (anterior === undefined) delete process.env.PRODUCTOS_API_URL;
    else process.env.PRODUCTOS_API_URL = anterior;
  });

  it('por defecto usa la API vigente (apisemana2)', () => {
    delete process.env.PRODUCTOS_API_URL;
    expect(urlProductos()).toBe(`${API_REST_POR_DEFECTO}/productos`);
    expect(urlProductos()).toBe('https://apisemana2.onrender.com/api/v1/productos');
  });

  it('respeta PRODUCTOS_API_URL y limpia la barra final y los espacios', () => {
    process.env.PRODUCTOS_API_URL = ' http://localhost:3000/api/v1/ \r\n';
    expect(urlProductos()).toBe('http://localhost:3000/api/v1/productos');
  });
});

describe('timeoutApiMs (P5-02)', () => {
  afterEach(() => {
    delete process.env.PRODUCTOS_API_TIMEOUT_MS;
  });

  it('por defecto 45 s', () => {
    expect(timeoutApiMs()).toBe(TIMEOUT_API_POR_DEFECTO_MS);
  });

  it('acepta un valor valido y descarta uno invalido', () => {
    process.env.PRODUCTOS_API_TIMEOUT_MS = '5000';
    expect(timeoutApiMs()).toBe(5000);
    process.env.PRODUCTOS_API_TIMEOUT_MS = 'abc';
    expect(timeoutApiMs()).toBe(TIMEOUT_API_POR_DEFECTO_MS);
  });
});

describe('playgroundActivo (P5-04)', () => {
  afterEach(() => {
    delete process.env.GRAPHQL_PLAYGROUND;
  });

  it('apagado por defecto y encendido solo con "true"', () => {
    expect(playgroundActivo()).toBe(false);
    process.env.GRAPHQL_PLAYGROUND = '1';
    expect(playgroundActivo()).toBe(false);
    process.env.GRAPHQL_PLAYGROUND = 'true';
    expect(playgroundActivo()).toBe(true);
  });
});
