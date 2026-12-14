import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateQuotes1797266452386 implements MigrationInterface {
  name = 'CreateQuotes1797266452386';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "quotes" ("id" uuid NOT NULL, "owner_id" uuid NOT NULL, "address" text NOT NULL, "monthly_consumption_kwh" numeric(12,3) NOT NULL, "system_size_kw" numeric(12,3) NOT NULL, "down_payment" numeric(12,2) NOT NULL, "currency" character varying(3) NOT NULL DEFAULT 'EUR', "system_price" numeric(14,2) NOT NULL, "principal" numeric(14,2) NOT NULL, "risk_band" character varying(1) NOT NULL, "apr" numeric(5,2) NOT NULL, "offers" jsonb NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "CK_quotes_risk_band" CHECK ("risk_band" IN ('A', 'B', 'C')), CONSTRAINT "PK_quotes" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "quotes" ADD CONSTRAINT "FK_quotes_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE`,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_quotes_owner_id" ON "quotes" ("owner_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IX_quotes_owner_id"`);
    await queryRunner.query(
      `ALTER TABLE "quotes" DROP CONSTRAINT "FK_quotes_owner"`,
    );
    await queryRunner.query(`DROP TABLE "quotes"`);
  }
}
