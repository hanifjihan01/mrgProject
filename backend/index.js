import express from "express";
import cors from "cors";
import session from "express-session";
import db, {hosted} from "./config/Database.js";
import SequelizeStore from "connect-session-sequelize";
import { fileURLToPath } from "url";
import ProductRoute from "./routes/ProductRoute.js"
import AuthRoute from "./routes/AuthRoute.js";

const app = express();
const publicOrigin = process.env.RAILWAY_PUBLIC_DOMAIN
    ? "https://" + process.env.RAILWAY_PUBLIC_DOMAIN : process.env.RENDER_EXTERNAL_URL;
if (hosted) app.set("trust proxy", 1);
app.get("/health", (req, res) => res.json({status: "ok"}));
if (hosted) app.get("/", (req,res) => res.json({service: "MRG Approval API", health: "/health"}));

const sessionStore = SequelizeStore(session.Store);

const store = new sessionStore({
    db,
    tableName: "sessions"
});

app.use(session({
    secret: process.env.SESS_SECRET,
    resave: false,
    saveUninitialized: false,
    store: store,
    cookie: {
        secure: hosted ? true : 'auto',
        sameSite: hosted ? 'none' : 'lax',
        httpOnly: true
    }
}));

const origin = process.env.FRONTEND_ORIGIN || 'http://localhost:3000';
app.use(cors({
    credentials:true,
    origin
}));
app.use((req, res, next) => {
    if (hosted && req.headers.origin && req.headers.origin !== origin &&
        req.headers.origin !== publicOrigin && req.method !== "GET") {
        return res.sendStatus(403);
    }
    next();
});
app.use(express.json());

app.use(ProductRoute);
app.use(AuthRoute);
app.use((err, req, res, next) => {
    if (err.status === 413) return res.status(413).json({msg: "Ukuran file maksimal 5 MB."});
    res.status(err.status || 500).json({msg: "Permintaan gagal diproses."});
});

const build = fileURLToPath(new URL("../frontend/build/", import.meta.url));
app.use(express.static(build, {index: false}));
app.get(["/", "/dashboard", "/manager", "/finance", "/officer"], (req, res) =>
    res.sendFile("index.html", {root: build}));

async function start() {
    await db.authenticate();
    if (hosted) {
        const {readFileSync} = await import("node:fs");
        const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
        const upgrades = readFileSync(new URL("./approval.sql", import.meta.url), "utf8");
        await db.transaction(async transaction => {
            await db.query("SELECT pg_advisory_xact_lock(729164)", {transaction});
            await db.query(schema + "\n" + upgrades, {transaction});
        });
    }
    await db.query('SELECT product.status FROM users, product, sessions LIMIT 0');
    app.listen(process.env.PORT || process.env.APP_PORT, () => {
        console.log("Backend running on port", process.env.PORT || process.env.APP_PORT);
    });
}

start().catch(error => {
    console.error("PostgreSQL startup failed:", error.message);
    process.exit(1);
});
