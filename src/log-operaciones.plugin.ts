import { Logger } from '@nestjs/common';
import type { ApolloServerPlugin } from '@apollo/server';

/**
 * P5-08: una linea por operacion GraphQL con su nombre, la duracion y los codigos de error.
 * No registra variables ni el texto de la consulta.
 */
export function logOperaciones(logger = new Logger('GraphQL')): ApolloServerPlugin {
  return {
    requestDidStart() {
      const inicio = Date.now();
      return Promise.resolve({
        willSendResponse(ctx) {
          const nombre = ctx.operationName ?? ctx.operation?.operation ?? 'desconocida';
          const codigos = (ctx.errors ?? []).map((e) => (typeof e.extensions?.code === 'string' ? e.extensions.code : 'ERROR'));
          const linea = `operacion=${nombre} ms=${Date.now() - inicio} errores=${codigos.length ? codigos.join(',') : 0}`;
          if (codigos.length) logger.warn(linea);
          else logger.log(linea);
          return Promise.resolve();
        },
      });
    },
  };
}
