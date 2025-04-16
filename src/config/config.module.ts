import { Module } from '@nestjs/common';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import * as path from 'path';

@Module({
  imports: [
    NestConfigModule.forRoot({
      isGlobal: true,
      // Tenta um caminho relativo a partir do diretório 'src' para a raiz do projeto
      envFilePath: path.resolve(__dirname, '..', '..', '.env'),
      cache: false, // Desabilita o cache para depuração
    }),
  ],
})
export class ConfigModule {}
