# Shark Bot

Bot Discord em NestJS com módulos para perguntas frequentes e gerenciamento de whitelist. A configuração e a persistência ficam separadas dos comandos.

![Fluxo técnico entre Discord, módulos de aplicação e dados.](docs/preview.webp)

<sub>Fluxo técnico entre Discord, módulos de aplicação e dados.</sub>

[Módulo Discord](src/discord/discord.module.ts) · [Módulos do bot](src/modules/) · [Persistência](src/db/)

## Arquitetura

| Área | Implementação |
| --- | --- |
| Discord | Necord e discord.js conectam os eventos da plataforma aos módulos NestJS. |
| Domínio | Módulos definidos para FAQ e whitelist. |
| Persistência | Serviço Supabase na camada de dados. |

## Desenvolvimento

~~~sh
npm ci
npm run build
~~~

Para iniciar uma instância interativa, configure o bot e o banco de testes do seu ambiente antes de executar npm run start:dev.
