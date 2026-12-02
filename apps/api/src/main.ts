import "reflect-metadata";
import { Logger, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const jwtSecret = config.get<string>("JWT_SECRET") ?? "";
  if (jwtSecret.length < 16) {
    throw new Error("JWT_SECRET must be set to at least 16 characters");
  }

  app.setGlobalPrefix("api");
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableCors({ origin: config.get<string>("CORS_ORIGIN") ?? true });

  const port = Number(config.get<string>("API_PORT") ?? 4000);
  await app.listen(port);
  new Logger("Bootstrap").log(`API listening on http://localhost:${port}/api`);
}

void bootstrap();
