import Product from "../models/ProductModel.js";
import User from "../models/UserModel.js";
import { Op } from "sequelize";

function scope(req) {
    switch (req.role) {
        case "Officer": return { userId: req.userId };
        case "manager": return {managerId: req.userId, userId: {[Op.ne]: req.userId}};
        case "finance": return {
            financeId: req.userId, status: {[Op.in]: ["pending_finance", "approved", "rejected_finance"]}
        };
        default: return null;
    }
}

export async function approvers(req, res) {
    if (req.role !== "Officer") return res.sendStatus(403);
    res.json(await User.findAll({
        where: {role: ["manager", "finance"]},
        attributes: ["id", "name", "email", "role"], order: [["name", "ASC"], ["id", "ASC"]]
    }));
}

export async function list(req, res) {
    const where = scope(req);
    if (!where) return res.sendStatus(403);
    if (req.params.id) where.uuid = req.params.id;
    const rows = await Product.findAll({
        where, attributes: { exclude: ["proof", "userId"] },
        include: ["user", "manager", "finance"].map(as => ({model: User, as, attributes: ["name"]})),
        order: [["updatedAt", "DESC"], ["id", "DESC"]]
    });
    if (!req.params.id) return res.json(rows);
    if (!rows.length) return res.sendStatus(404);
    res.json(rows[0]);
}

function result(res, count) {
    if (!count) return res.status(409).json({msg: "Pengajuan tidak tersedia atau sudah diproses. Muat ulang daftar."});
    res.sendStatus(204);
}

export async function edit(req, res) {
    if (req.role !== "Officer") return res.sendStatus(403);
    const where = {uuid: req.params.id, userId: req.userId, status: "pending_manager"};
    if (req.method === "DELETE") return result(res, await Product.destroy({where}));
    // Older approvals may have reached Finance before recipients were recorded.
    if (req.method === "PATCH" && Object.keys(req.body).length === 1 && "financeId" in req.body) {
        const {financeId} = req.body;
        if (!Number.isInteger(financeId) || financeId < 1 || financeId > 2147483647 ||
            !await User.count({where:{id:financeId, role:"finance"}})) {
            return res.status(400).json({msg:"Pilih akun Finance yang valid."});
        }
        const [count] = await Product.update({financeId}, {
            where: {...where, status:"pending_finance", financeId:null}
        });
        return result(res, count);
    }
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const amount = req.body.amount;
    if (name.length < 3 || name.length > 100 || !Number.isInteger(amount) || amount < 1 || amount > 2147483647) {
        return res.status(400).json({msg: "Nama barang harus 3–100 karakter dan jumlah harus bilangan bulat positif."});
    }
    const {managerId, financeId} = req.body;
    const validId = id => Number.isInteger(id) && id > 0 && id <= 2147483647;
    if (!validId(managerId) || !validId(financeId) || await User.count({where: {[Op.or]: [
        {id:managerId, role:"manager"}, {id:financeId, role:"finance"}
    ]}}) !== 2) {
        return res.status(400).json({msg:"Pilih Manager dan Finance yang sesuai."});
    }
    const fields = {name, amount, managerId, financeId};
    if (req.method === "POST") {
        const row = await Product.create({...fields, userId: req.userId});
        return res.status(201).json({uuid: row.uuid});
    }
    const [count] = await Product.update(fields, {where});
    result(res, count);
}

const signatures = {
    "image/png": "89504e470d0a1a0a",
    "image/jpeg": "ffd8ff",
    "application/pdf": "255044462d"
};

export async function decide(req, res) {
    const manager = req.role === "manager";
    if (!manager && req.role !== "finance") return res.sendStatus(403);
    const where = {...scope(req), uuid: req.params.id, status: manager ? "pending_manager" : "pending_finance"};
    const changes = manager ? {managerId:req.userId, managerAt:new Date()} : {financeId:req.userId, financeAt:new Date()};
    if (req.params.action === "reject") {
        const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
        if (!reason || reason.length > 1000) return res.status(400).json({msg: "Isi alasan penolakan (maksimal 1.000 karakter)."});
        changes.reason = reason;
        changes.status = manager ? "rejected_manager" : "rejected_finance";
    } else if (manager) {
        changes.status = "pending_finance";
    } else {
        const type = req.get("Content-Type");
        const signature = signatures[type];
        if (!Buffer.isBuffer(req.body) || typeof signature !== "string" ||
            !req.body.subarray(0, 8).toString("hex").startsWith(signature) || req.body.length <= 8) {
            return res.status(400).json({msg: "Lampirkan bukti transfer PNG, JPG atau PDF hingga 5 MB."});
        }
        Object.assign(changes, {status: "approved", proof: req.body, proofType: type});
    }
    // Match the current stage in the UPDATE so only one concurrent decision can win.
    const [count] = await Product.update(changes, {where});
    result(res, count);
}

export async function download(req, res) {
    const where = scope(req);
    if (!where) return res.sendStatus(403);
    const row = await Product.findOne({where: {...where, uuid: req.params.id, status: "approved"},
        attributes: ["proof", "proofType"]});
    if (!row?.proof) return res.sendStatus(404);
    const ext = row.proofType.split("/")[1];
    res.set({"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"})
        .attachment("bukti-transfer." + ext).send(row.proof);
}
