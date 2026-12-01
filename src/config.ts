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
