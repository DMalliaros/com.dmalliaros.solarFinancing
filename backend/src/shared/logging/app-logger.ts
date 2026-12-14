import { Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { getCorrelationId } from '../correlation/correlation.context.js';

type LogFields = Record<string, unknown>;

/**
 * Application-facing logger.
 *
 * Wraps the request-aware PinoLogger and merges the current correlation ID so
 * a service can log without knowing where the ID comes from.
 */
@Injectable()
export class AppLogger {
  constructor(private readonly logger: PinoLogger) {}

  debug(message: string, fields?: LogFields): void {
    this.logger.debug(this.withCorrelation(fields), message);
  }

  info(message: string, fields?: LogFields): void {
    this.logger.info(this.withCorrelation(fields), message);
  }

  warn(message: string, fields?: LogFields): void {
    this.logger.warn(this.withCorrelation(fields), message);
  }

  error(message: string, fields?: LogFields): void {
    this.logger.error(this.withCorrelation(fields), message);
  }

  private withCorrelation(fields?: LogFields): LogFields {
    const correlationId = getCorrelationId();
    return correlationId ? { ...fields, correlationId } : { ...fields };
  }
}
