import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from '@nestjs/common'; // Import Logger

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Enable graceful shutdown hooks
  app.enableShutdownHooks();
  // Use NestJS logger (optional, but recommended)
  // app.useLogger(app.get(Logger));
  await app.listen(3000); // Or another port if 3000 is used
  Logger.log(
    `🚀 Application is running on: ${await app.getUrl()}`,
    'Bootstrap',
  ); // Use Logger
}
bootstrap();
