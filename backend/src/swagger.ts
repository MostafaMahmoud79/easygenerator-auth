import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Path of the interactive API documentation (and `${SWAGGER_PATH}-json`). */
export const SWAGGER_PATH = 'docs';

/** Serves the OpenAPI document and Swagger UI; shared by `main.ts` and the Vercel handler. */
export function setupSwagger(app: INestApplication): void {
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Authentication API')
    .setDescription(
      'Sign up, sign in and session endpoints for the authentication module built for the ' +
        'Easygenerator full stack technical assessment.',
    )
    .setVersion('1.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup(SWAGGER_PATH, app, document, {
    customSiteTitle: 'Authentication API docs',
    swaggerOptions: { persistAuthorization: true },
  });
}
