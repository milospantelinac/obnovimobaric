import { Global, Module } from '@nestjs/common';
import { type Env, loadEnv } from './env.js';

/** Injection token for the validated configuration: `@Inject(ENV) private readonly env: Env`. */
export const ENV = Symbol('ENV');

@Global()
@Module({
  providers: [{ provide: ENV, useFactory: (): Env => loadEnv() }],
  exports: [ENV],
})
export class ConfigModule {}
