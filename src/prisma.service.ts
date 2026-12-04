import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';
import { config } from './config.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    // Small pool per pod: replicas x max must stay under RDS max_connections.
    super({ adapter: new PrismaPg({ connectionString: config.databaseUrl, max: 10 }) });
  }

  async onModuleInit() {
    await this.$connect();
  }

  // Called on SIGTERM via enableShutdownHooks, after in-flight requests finish.
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
