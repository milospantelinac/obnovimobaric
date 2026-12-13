import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { APP_OPTIONS, configureApp } from './app.setup.js';
import { ENV } from './common/config/config.module.js';
import type { Env } from './common/config/env.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, APP_OPTIONS);
app.useLogger(app.get(Logger));
configureApp(app);

const server = await app.listen(app.get<Env>(ENV).PORT, '0.0.0.0');

// Longer than nginx keeps its connections open (60 s). Otherwise nginx sometimes reuses one that has
// just been closed here, and a visitor gets an error for no reason.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 70_000;
