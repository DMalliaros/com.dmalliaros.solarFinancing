import { Global, Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import {
  CONFIGURATION,
  type Configuration,
} from '../../config/configuration.js';
import { AppLogger } from './app-logger.js';
import { createPinoHttpOptions } from './logging.config.js';

@Global()
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [CONFIGURATION],
      useFactory: (config: Configuration) => ({
        pinoHttp: createPinoHttpOptions(config),
      }),
    }),
  ],
  providers: [AppLogger],
  exports: [AppLogger],
})
export class LoggingModule {}
