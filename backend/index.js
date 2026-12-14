import express from "express";
import cors from "cors";
import session from "express-session";
import db from "./config/Database.js";
import SequelizeStore from "connect-session-sequelize";
import { fileURLToPath } from "url";
import ProductRoute from "./routes/ProductRoute.js"
import AuthRoute from "./routes/AuthRoute.js";

const app = express();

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
        secure: 'auto'
    }
}));

app.use(cors({
    credentials:true,
    origin: process.env.FRONTEND_ORIGIN || 'http://localhost:3000'
}));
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
    await db.query('SELECT product.status FROM users, product, sessions LIMIT 0');
    app.listen(process.env.PORT || process.env.APP_PORT, () => {
        console.log("Backend running on port", process.env.PORT || process.env.APP_PORT);
    });
}

start().catch(error => {
    console.error("PostgreSQL startup failed:", error.message);
    process.exit(1);
});
