import { productionConfiguration } from './profiles/production.config.js';
import { stagingConfiguration } from './profiles/staging.config.js';
import type { Configuration } from './configuration.types.js';

export const CONFIGURATION = Symbol('CONFIGURATION');

export function loadConfiguration(
  env: NodeJS.ProcessEnv = process.env,
): Configuration {
  const nodeEnv = env.NODE_ENV?.trim().toLowerCase();
  return nodeEnv === 'production'
    ? productionConfiguration(env)
    : stagingConfiguration(env);
}

export type { Configuration };
