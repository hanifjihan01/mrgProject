import { Sequelize } from "sequelize";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

for (const file of [".env.local", ".env"]) {
    dotenv.config({ path: fileURLToPath(new URL("../" + file, import.meta.url)) });
}

const db = new Sequelize(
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
