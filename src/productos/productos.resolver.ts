import { Logger } from '@nestjs/common';
import { Resolver, Query, Args, Int, Float } from '@nestjs/graphql';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { GraphQLError } from 'graphql';
import { Producto } from './producto.model.js';
import { urlProductos } from '../config.js';

export const CACHE_LISTA_MS = 5000;

/** Error de la API REST, sin pila ni detalles internos (P5-01). */
function errorDeLaApi(): GraphQLError {
  return new GraphQLError('La API de productos no respondio correctamente', {
    extensions: { code: 'UPSTREAM_ERROR' },
  });
}

/** P5-07: argumentos invalidos -> BAD_USER_INPUT, sin llamar a la API REST. */
function argumentoInvalido(mensaje: string): GraphQLError {
  return new GraphQLError(mensaje, { extensions: { code: 'BAD_USER_INPUT' } });
}

/**
 * P5-12: la respuesta de la API REST se valida antes de devolverla. Si no tiene la forma esperada
 * se responde UPSTREAM_ERROR en lugar de un error interno de GraphQL. Se mantiene la nulabilidad
 * del esquema ([Producto!]!): un fallo de la API anula esa parte de la respuesta, de forma explicita.
 */
export function esProducto(valor: unknown): valor is Producto {
  const p = valor as Partial<Producto> | null;
  return (
    typeof p === 'object' &&
    p !== null &&
    Number.isInteger(p.id) &&
    typeof p.nombre === 'string' &&
    typeof p.precio === 'number' &&
    Number.isFinite(p.precio)
  );
}

function estadoHttp(error: unknown): number | undefined {
  return (error as { response?: { status?: number } } | null)?.response?.status;
}

@Resolver(() => Producto)
export class ProductosResolver {
  private readonly logger = new Logger('ProductosResolver');

  private readonly apiUrl = urlProductos();

  /** P5-03: la lista se pide una sola vez por ventana de 5 s, aunque la consulta use varios alias. */
  private listaEnCurso?: { promesa: Promise<Producto[]>; expira: number };

  constructor(private readonly http: HttpService) {}

  /** GET a la API REST; ante un fallo registra una linea y lanza un error controlado. */
  private async obtener<T>(url: string): Promise<T> {
    try {
      const { data } = await firstValueFrom(this.http.get<T>(url));
      return data;
    } catch (error) {
      if (estadoHttp(error) === 404) throw error;
      const codigo = estadoHttp(error) ?? (error as { code?: string }).code ?? 'sin-codigo';
      this.logger.warn(`GET ${url} fallo: ${codigo}`);
      throw errorDeLaApi();
    }
  }

  private lista(): Promise<Producto[]> {
    const ahora = Date.now();
    if (!this.listaEnCurso || this.listaEnCurso.expira <= ahora) {
      const promesa = this.obtener<unknown>(this.apiUrl).then((datos) => {
        if (!Array.isArray(datos) || !datos.every(esProducto)) {
          this.logger.warn(`GET ${this.apiUrl}: respuesta con forma inesperada`);
          throw errorDeLaApi();
        }
        return datos;
      });
      this.listaEnCurso = { promesa, expira: ahora + CACHE_LISTA_MS };
      // Un fallo no se guarda: la siguiente consulta vuelve a intentarlo.
      promesa.catch(() => {
        if (this.listaEnCurso?.promesa === promesa) this.listaEnCurso = undefined;
      });
    }
    return this.listaEnCurso.promesa;
  }

  @Query(() => [Producto])
  async productos(): Promise<Producto[]> {
    return this.lista();
  }

  @Query(() => Producto, { nullable: true })
  async productoPorId(
    @Args('id', { type: () => Int }) id: number,
  ): Promise<Producto | null> {
    if (id < 1) throw argumentoInvalido('id debe ser un entero mayor que 0');
    try {
      const datos = await this.obtener<unknown>(`${this.apiUrl}/${id}`);
      if (!esProducto(datos)) {
        this.logger.warn(`GET ${this.apiUrl}/${id}: respuesta con forma inesperada`);
        throw errorDeLaApi();
      }
      return datos;
    } catch (error) {
      // P5-01: un id inexistente es "no hay producto" (null), no un error interno.
      if (estadoHttp(error) === 404) return null;
      throw error;
    }
  }

  @Query(() => [Producto])
  async productosBaratos(
    @Args('precioMaximo', { type: () => Float }) precioMaximo: number,
  ): Promise<Producto[]> {
    if (!Number.isFinite(precioMaximo) || precioMaximo <= 0) {
      throw argumentoInvalido('precioMaximo debe ser mayor que 0');
    }
    const data = await this.lista();
    return data.filter((p) => p.precio <= precioMaximo);
  }
}
