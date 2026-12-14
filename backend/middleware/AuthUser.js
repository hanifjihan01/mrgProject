import User from "../models/UserModel.js";

export const verifyUser = async (req, res, next) =>{
    if(!req.session.userId){
        return res.status(401).json({msg: "mohon login ke akun anda"});
    }
    const user = await User.findOne({
        attributes: ["id","uuid","name","email","role","activeLogin"],
        where: {uuid: req.session.userId}
    });
    if (!user || !req.session.loginId || user.activeLogin !== req.session.loginId) {
        const replaced = Boolean(user && req.session.loginId && user.activeLogin);
        return req.session.destroy(() => res.status(401).json({
            code: replaced ? "SESSION_REPLACED" : "SESSION_EXPIRED",
            msg: replaced ? "Akun Anda baru saja masuk di perangkat lain. Silakan masuk kembali." : "Sesi berakhir. Silakan masuk kembali."
        }));
    }
    const {id, uuid, name, email, role} = user;
    req.userId = id;
    req.role = role;
    req.profile = {uuid, name, email, role};
    next();
}

export const officerOnly = async (req, res, next) =>{
    
    const user = await User.findOne({
        where: {
            uuid: req.session.userId
        }
    });
    if(!user) return res.status(404).json({msg: "User tidak ditemukan"});
    if(user.role !== "Officer") return res.status(403).json({msg: "Akses terlarang"});
    next();
}
