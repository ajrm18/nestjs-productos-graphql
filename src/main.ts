import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configurarApp } from './configurar-app.js';

async function bootstrap() {
  // P5-06: sin @nestjs/observe (credenciales de marcador y errores de telemetria en cada arranque).
  const app = await NestFactory.create(AppModule);
  configurarApp(app);
  await app.listen(process.env.PORT ?? 3000);
}

// Un fallo al arrancar (puerto ocupado, etc.) se registra en una linea y sale con codigo 1.
bootstrap().catch((error: unknown) => {
  const motivo = error instanceof Error ? error.message : String(error);
  new Logger('Bootstrap').error(`No se pudo arrancar el servidor GraphQL: ${motivo}`);
  process.exit(1);
});
