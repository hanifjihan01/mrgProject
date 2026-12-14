import { Sequelize } from "sequelize";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

export const hosted = Boolean(process.env.RAILWAY_PROJECT_ID || process.env.RENDER === "true");
for (const file of hosted ? [] : [".env.local", ".env"]) {
    dotenv.config({ path: fileURLToPath(new URL("../" + file, import.meta.url)) });
}

if (hosted && (!process.env.DATABASE_URL || !process.env.SESS_SECRET)) {
    throw new Error("Set DATABASE_URL and SESS_SECRET in the hosting dashboard");
}
const remote = process.env.DATABASE_URL && new URL(process.env.DATABASE_URL);
if (remote) remote.searchParams.set("sslmode", "verify-full");
const db = remote ? new Sequelize(remote.href, {
    dialect: "postgres",
    logging: false,
    dialectOptions: {ssl: {require: true, rejectUnauthorized: true}},
    pool: {max: 4, min: 0, idle: 10000}
}) : new Sequelize(
    process.env.DB_NAME || "mrg",
    process.env.DB_USER || "postgres",
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT || 5432),
        dialect: "postgres",
        logging: false
    }
);

export default db;
