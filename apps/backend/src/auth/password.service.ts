import { Inject, Injectable } from '@nestjs/common';
import argon2 from 'argon2';
import { ENV } from '../common/config/config.module.js';
import type { Env } from '../common/config/env.js';

const COST = { memoryCost: 47_104, timeCost: 2, parallelism: 1 };

/** Tests create hundreds of accounts; they check the logic, not the cost. */
const TEST_COST = { memoryCost: 1024, timeCost: 2, parallelism: 1 };

/** Argon2id. The cost is stored inside each hash, so raising it later doesn't lock anybody out. */
export function hashPassword(password: string, cost = COST): Promise<string> {
  return argon2.hash(password, { type: argon2.argon2id as 2, ...cost });
}

@Injectable()
export class PasswordService {
  private readonly cost;
  private readonly decoy: Promise<string>;

  constructor(@Inject(ENV) env: Env) {
    this.cost = env.isTest ? TEST_COST : COST;
    this.decoy = this.hash('decoy password that nobody has');
  }

  hash(password: string): Promise<string> {
    return hashPassword(password, this.cost);
  }

  async verify(hash: string | null | undefined, password: string): Promise<boolean> {
    if (!hash) {
      // Takes as long as a real check, so response time doesn't reveal which accounts exist.
      await argon2.verify(await this.decoy, password);
      return false;
    }
    return argon2.verify(hash, password);
  }
}
