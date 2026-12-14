import User from "../models/UserModel.js";
import  argon2  from "argon2";
import {fn, col, where} from "sequelize";
import {randomUUID} from "node:crypto";
import {promisify} from "node:util";

const normalize = value => typeof value === "string" ? value.trim().toLowerCase() : "";

export async function register(req, res, next) {
    const {password, role} = req.body;
    const email = normalize(req.body.email);
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    if (!["Officer", "manager", "finance"].includes(role) || name.length < 3 || name.length > 100 ||
        !email || email.length > 255 || typeof password !== "string" || password.length < 8 || password.length > 128) {
        return res.status(400).json({msg:"Periksa nama, email, peran, dan panjang kata sandi (8–128 karakter)."});
    }
    const localDemo = !process.env.RAILWAY_PROJECT_ID && !process.env.RENDER && process.env.NODE_ENV !== "production" &&
        ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
    if (role !== "Officer" && !localDemo &&
        (!process.env.REGISTRATION_CODE || req.body.code !== process.env.REGISTRATION_CODE)) {
        return res.status(403).json({msg:"Masukkan kode undangan yang valid dari administrator."});
    }
    try {
        await User.create({name, email, role, password: await argon2.hash(password)});
        res.status(201).json({email});
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") return res.status(409).json({msg:"Email sudah terdaftar."});
        if (error.name === "SequelizeValidationError") return res.status(400).json({msg:"Periksa nama dan alamat email."});
        next(error);
    }
}

export const Login = async(req,res) =>{
    const user = await User.findOne({where: where(fn("lower", col("email")), normalize(req.body.email))});
    if(!user) return res.status(404).json({msg: "User tidak ditemukan"});
    const match = await argon2.verify(user.password, req.body.password);
    if(!match) return res.status(400).json({msg: "Password Salah"});
    const {uuid, name, email, role} = user;
    await promisify(req.session.regenerate).call(req.session);
    const activeLogin = randomUUID();
    req.session.userId = uuid;
    req.session.loginId = activeLogin;
    await promisify(req.session.save).call(req.session);
    // Publish only persisted sessions. Concurrent logins compete on one user row.
    await User.update({activeLogin}, {where:{id:user.id}, silent:true});
    res.status(200).json({uuid, name, email, role});
}

export const Me = (req, res) =>{
    res.set("Cache-Control","no-store").json(req.profile);
}

export const logOut = (req, res) => {
    req.session.destroy((err)=>{
        if(err) return res.status(400).json({msg: "tidak dapat logout"});
        res.status(200).json({msg: "anda telah logout"});
    });
}
