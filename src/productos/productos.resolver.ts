import { Logger } from '@nestjs/common';
import { Resolver, Query, Args, Int, Float } from '@nestjs/graphql';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { GraphQLError } from 'graphql';
import { Producto } from './producto.model.js';
import { urlProductos } from '../config.js';

/** Error de la API REST, sin pila ni detalles internos (P5-01). */
function errorDeLaApi(): GraphQLError {
  return new GraphQLError('La API de productos no respondio correctamente', {
    extensions: { code: 'UPSTREAM_ERROR' },
  });
}

function estadoHttp(error: unknown): number | undefined {
  return (error as { response?: { status?: number } } | null)?.response?.status;
}

@Resolver(() => Producto)
export class ProductosResolver {
  private readonly logger = new Logger('ProductosResolver');

  private readonly apiUrl = urlProductos();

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

  @Query(() => [Producto])
  async productos(): Promise<Producto[]> {
    return this.obtener<Producto[]>(this.apiUrl);
  }

  @Query(() => Producto, { nullable: true })
  async productoPorId(
    @Args('id', { type: () => Int }) id: number,
  ): Promise<Producto | null> {
    try {
      return await this.obtener<Producto>(`${this.apiUrl}/${id}`);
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
    const data = await this.obtener<Producto[]>(this.apiUrl);
    return data.filter((p) => p.precio <= precioMaximo);
  }
}
