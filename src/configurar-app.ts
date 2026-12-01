import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Configuracion comun de la app, compartida por main.ts y las pruebas e2e.
 * P5-10: sin X-Powered-By y con nosniff.
 */
export function configurarApp(app: INestApplication): void {
  const express = app.getHttpAdapter().getInstance() as { disable: (opcion: string) => void };
  express.disable('x-powered-by');
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
}
