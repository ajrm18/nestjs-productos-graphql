import { Controller, Get } from '@nestjs/common';

/** P5-08: health check para Render (healthCheckPath: /health). No llama a la API REST. */
@Controller('health')
export class HealthController {
  @Get()
  salud() {
    return { status: 'ok', servicio: 'nestjs-productos-graphql' };
  }
}
