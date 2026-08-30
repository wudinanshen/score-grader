import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  thresholds: text("thresholds").notNull(),
  qrUpdated: integer("qr_updated").notNull().default(0),
  updatedAt: text("updated_at").notNull(),
});
