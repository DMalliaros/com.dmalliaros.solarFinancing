import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUsers1797244201560 implements MigrationInterface {
  name = 'AddUsers1797244201560';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL, "username" character varying(50) NOT NULL, "email" character varying(254) NOT NULL, "password_hash" character varying(100) NOT NULL, "role" character varying(16) NOT NULL DEFAULT 'user', "must_change_password" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "CK_users_role" CHECK ("role" IN ('admin', 'user')), CONSTRAINT "PK_users" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UX_users_username_active" ON "users" (lower("username")) WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UX_users_email_active" ON "users" (lower("email")) WHERE "deleted_at" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UX_users_email_active"`);
    await queryRunner.query(`DROP INDEX "UX_users_username_active"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
