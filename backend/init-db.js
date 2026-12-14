import { readFileSync } from "fs";
import db from "./config/Database.js";

async function initialize() {
    const sql = readFileSync(new URL("../database.sql", import.meta.url), "utf8");
    const connection = await db.connectionManager.getConnection();
    try {
        // Keep the complete transaction on one connection, without rewriting SQL.
        await connection.query(sql);
        const { rows } = await connection.query(
            "SELECT current_database() AS database, (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM product) AS products"
        );
        console.log(rows[0]);
    } catch (error) {
        await connection.query("ROLLBACK");
        throw error;
    } finally {
        await db.connectionManager.releaseConnection(connection);
    }
}

initialize().catch(error => {
    console.error("Database initialization failed:", error.message);
    process.exitCode = 1;
}).finally(() => db.close());
