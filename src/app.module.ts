import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { HttpModule } from '@nestjs/axios';
import { join } from 'path';
import { ProductosResolver } from './productos/productos.resolver.js';
import { playgroundActivo, timeoutApiMs } from './config.js';
import { limiteDeConsulta } from './limite-consulta.js';
import { HealthController } from './health.controller.js';
import { logOperaciones } from './log-operaciones.plugin.js';

@Module({
  imports: [
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'schema.gql'),
      // P5-04: GraphiQL e introspeccion solo si GRAPHQL_PLAYGROUND=true (en Render se deja encendido
      // mientras dure la evaluacion del docente; se apaga cambiando la variable).
      playground: playgroundActivo(),
      introspection: playgroundActivo(),
      // Nunca se envia la pila de un error al cliente.
      includeStacktraceInErrorResponses: false,
      // P5-03: limite de campos raiz (alias) y de profundidad antes de ejecutar.
      validationRules: [limiteDeConsulta],
      // P5-08: una linea de log por operacion (nombre, duracion y codigos de error).
      plugins: [logOperaciones()],
    }),
    // P5-02: sin timeout, una API REST lenta dejaba las peticiones GraphQL colgadas.
    HttpModule.register({ timeout: timeoutApiMs(), maxRedirects: 3 }),
  ],
  controllers: [HealthController],
  providers: [ProductosResolver],
})
export class AppModule {}
