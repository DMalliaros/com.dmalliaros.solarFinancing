import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUsersAndNoteOwners1797244201560 implements MigrationInterface {
  name = 'AddUsersAndNoteOwners1797244201560';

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
    await queryRunner.query(`ALTER TABLE "notes" ADD "owner_id" uuid NULL`);
    await queryRunner.query(
      `ALTER TABLE "notes" ADD CONSTRAINT "FK_notes_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IX_notes_owner_id" ON "notes" ("owner_id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IX_notes_owner_id"`);
    await queryRunner.query(
      `ALTER TABLE "notes" DROP CONSTRAINT "FK_notes_owner"`,
    );
    await queryRunner.query(`ALTER TABLE "notes" DROP COLUMN "owner_id"`);
    await queryRunner.query(`DROP INDEX "UX_users_email_active"`);
    await queryRunner.query(`DROP INDEX "UX_users_username_active"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
