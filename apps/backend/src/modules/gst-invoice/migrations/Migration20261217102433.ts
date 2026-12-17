import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217102433 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "gst_invoice" drop constraint if exists "gst_invoice_number_unique";`);
    this.addSql(`create table if not exists "gst_invoice" ("id" text not null, "order_id" text not null, "kind" text check ("kind" in ('invoice', 'credit_note')) not null default 'invoice', "number" text not null, "fy" text not null, "seq" integer not null, "data" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gst_invoice_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_gst_invoice_order_id" ON "gst_invoice" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gst_invoice_number_unique" ON "gst_invoice" ("number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_gst_invoice_deleted_at" ON "gst_invoice" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "gst_invoice" cascade;`);
  }

}
