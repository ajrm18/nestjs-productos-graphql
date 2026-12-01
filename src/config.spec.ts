import { API_REST_POR_DEFECTO, urlProductos } from './config.js';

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
