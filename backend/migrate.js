import db from "./config/Database.js";
import { readFileSync } from "fs";

db.query(readFileSync(new URL("./approval.sql", import.meta.url), "utf8"))
    .then(() => console.log("Approval schema ready"))
    .catch(error => { console.error(error.message); process.exitCode = 1; })
    .finally(() => db.close());
