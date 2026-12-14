import { MigrationInterface, QueryRunner } from 'typeorm';

export class ReplaceUsernameWithFullName1797273598308 implements MigrationInterface {
  name = 'ReplaceUsernameWithFullName1797273598308';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "UX_users_username_active"`);
    await queryRunner.query(
      `ALTER TABLE "users" RENAME COLUMN "username" TO "full_name"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "full_name" TYPE character varying(100)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "full_name" TYPE character varying(50)`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" RENAME COLUMN "full_name" TO "username"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UX_users_username_active" ON "users" (lower("username")) WHERE "deleted_at" IS NULL`,
    );
  }
}
