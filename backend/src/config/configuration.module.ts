import { Global, Module } from '@nestjs/common';
import { CONFIGURATION, loadConfiguration } from './configuration.js';

@Global()
@Module({
  providers: [
    {
      provide: CONFIGURATION,
      useFactory: () => loadConfiguration(process.env),
    },
  ],
  exports: [CONFIGURATION],
})
export class ConfigurationModule {}
