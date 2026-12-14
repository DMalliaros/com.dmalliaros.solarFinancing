import 'reflect-metadata';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { UserEntity } from '../../users/repository/user.entity.js';
import type { QuoteOffer, RiskBand } from '../domain/pricing.js';

@Entity({ name: 'quotes' })
export class QuoteEntity {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => UserEntity, {
    lazy: true,
    createForeignKeyConstraints: false,
  })
  @JoinColumn({ name: 'owner_id' })
  owner?: Promise<UserEntity>;

  @Column({ type: 'text' })
  address: string;

  @Column({
    name: 'monthly_consumption_kwh',
    type: 'numeric',
    precision: 12,
    scale: 3,
  })
  monthlyConsumptionKwh: string;

  @Column({ name: 'system_size_kw', type: 'numeric', precision: 12, scale: 3 })
  systemSizeKw: string;

  @Column({ name: 'down_payment', type: 'numeric', precision: 12, scale: 2 })
  downPayment: string;

  @Column({ type: 'varchar', length: 3 })
  currency: string;

  @Column({ name: 'system_price', type: 'numeric', precision: 14, scale: 2 })
  systemPrice: string;

  @Column({ type: 'numeric', precision: 14, scale: 2 })
  principal: string;

  @Column({ name: 'risk_band', type: 'varchar', length: 1 })
  riskBand: RiskBand;

  @Column({ type: 'numeric', precision: 5, scale: 2 })
  apr: string;

  @Column({ type: 'jsonb' })
  offers: QuoteOffer[];

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;
}
