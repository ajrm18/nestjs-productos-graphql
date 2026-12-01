/**
 * Configuracion por variables de entorno.
 * P9-03: la API REST de la Practica 3 (nestjs-productos-api.onrender.com) ya no responde;
 * la URL se lee de PRODUCTOS_API_URL y por defecto apunta a la API vigente (apisemana2).
 */
export const API_REST_POR_DEFECTO = 'https://apisemana2.onrender.com/api/v1';

export function urlProductos(): string {
  const base = (process.env.PRODUCTOS_API_URL ?? API_REST_POR_DEFECTO).trim().replace(/\/+$/, '');
  return `${base}/productos`;
}

/**
 * P5-02: tiempo maximo de espera hacia la API REST. 45 s cubre el arranque en frio de Render free
 * (unos 30-40 s) sin dejar peticiones colgadas indefinidamente.
 */
export const TIMEOUT_API_POR_DEFECTO_MS = 45000;

export function timeoutApiMs(): number {
  const valor = Number(process.env.PRODUCTOS_API_TIMEOUT_MS);
  return Number.isFinite(valor) && valor > 0 ? valor : TIMEOUT_API_POR_DEFECTO_MS;
}

/** P5-04: GraphiQL y la introspeccion solo se activan a proposito. */
export function playgroundActivo(): boolean {
  return process.env.GRAPHQL_PLAYGROUND?.trim() === 'true';
}
