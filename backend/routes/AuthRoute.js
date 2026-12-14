import  express  from "express";
import {Login, logOut, Me, register} from "../controllers/Auth.js";
import {verifyUser} from "../middleware/AuthUser.js";


const router = express.Router();

const wrap = fn => (req,res,next) => fn(req,res,next).catch(next);
router.get('/me', wrap(verifyUser), Me);
router.post('/login', wrap(Login));
router.post('/register', register);
router.delete('/logout', logOut);

export default router;
