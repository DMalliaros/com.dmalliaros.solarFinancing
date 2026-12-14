import { ApiProperty } from '@nestjs/swagger';

export enum HealthStatus {
  Ok = 'ok',
}

export class HealthResponse {
  @ApiProperty({ enum: HealthStatus, example: HealthStatus.Ok })
  status: HealthStatus = HealthStatus.Ok;
}
