import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawn} from "node:child_process";
import {setTimeout as wait} from "node:timers/promises";
import db from "./config/Database.js";

assert.equal(process.env.DB_NAME, "mrg_workflow_test", "Use a new empty mrg_workflow_test database");
assert.equal(process.env.DB_HOST, "127.0.0.1");
const base = "http://127.0.0.1:5059";
const sql = readFileSync(new URL("../database.sql", import.meta.url), "utf8");
await db.query(sql);
const app = spawn(process.execPath, ["index.js"], {
    cwd: new URL(".", import.meta.url), stdio: "inherit",
    env: {...process.env, PORT:"5059", SESS_SECRET:crypto.randomUUID()}
});
const cookies = {};
async function call(role, method, path, body, status = 200) {
    const headers = {"Content-Type": Buffer.isBuffer(body) ? "image/png" : "application/json"};
    if (cookies[role]) headers.cookie = cookies[role];
    const r = await fetch(base + path, {method, headers, body: Buffer.isBuffer(body) ? body : JSON.stringify(body)});
    if (r.headers.has("set-cookie")) cookies[role] = r.headers.get("set-cookie").split(";")[0];
    if (status === null) return r.status;
    assert.equal(r.status, status, role + " " + path + " " + r.status);
    if (r.headers.get("content-type")?.includes("json")) return r.json();
    return Buffer.from(await r.arrayBuffer());
}

try {
    for (let i = 0; i < 200; i++) {
        if (app.exitCode !== null) throw new Error("Backend stopped");
        try { await fetch(base + "/me"); break; } catch { await wait(150); }
    }
    const o = "Officer", m = "manager", f = "finance";
    const account = {name:"Akun Demo", password:"contoh-123", email:"test@example.org"};
    await call("new","POST","/register",{...account,role:"admin"},400);
    for (const role of [o,m,f]) {
        const payload = {...account,role,email:role+"@example.org"};
        await call("new","POST","/register",payload,201);
        await call("new","POST","/register",{...payload,email:payload.email.toUpperCase()},409);
        assert.equal((await call("new","POST","/login",payload)).role,role);
        await call("new","DELETE","/logout");
    }
    for (const [role, email] of [[o,"officer11"],[m,"manager"],[f,"jihan03"]]) {
        const user = await call(role,"POST","/login",{email:email+"@gmail.com", password:"654321"});
        assert.equal(user.role,role);
        cookies.old = cookies[role];
        await call("guest","POST","/login",{email:user.email,password:"invalid"},400);
        await call("old","GET","/me");
        delete cookies[role];
        await call(role,"POST","/login",{email:user.email,password:"654321"});
        const denied = await call("old","GET","/me",undefined,401);
        assert.equal(denied.code,"SESSION_REPLACED");
        await call("old","GET","/products",undefined,401);
        await call("old","DELETE","/logout");
        assert.equal((await call(role,"GET","/me")).uuid,user.uuid);
    }
    const list = role => call(role,"GET","/products");
    const people = await call(o,"GET","/products/approvers");
    assert.ok(people.every(p=>[m,f].includes(p.role) && !p.password));
    const id = email => people.find(p=>p.email===email).id;
    const item = {name:"Monitor",amount:2, managerId:id("manager@gmail.com"), financeId:id("jihan03@gmail.com")};
    for (const role of [m,f]) await call(role+"2","POST","/login",{...account,email:role+"@example.org"});
    await call(o,"POST","/products",{...item,managerId:item.financeId},400);
    await call(o,"POST","/products",{...item,financeId:null},400);
    const create = async () => "/products/" + (await call(o,"POST","/products",item,201)).uuid;
    const reject = {reason:"Di luar anggaran"};
    const png = readFileSync(new URL("../frontend/public/logo192.png",import.meta.url));
    await call("guest","GET","/products",undefined,401);
    const [legacy] = await db.query('SELECT uuid FROM product ORDER BY id LIMIT 2');
    await db.query("UPDATE product SET status='pending_finance' WHERE uuid=$1", {bind:[legacy[1].uuid]});
    for (const role of [m,f,"manager2","finance2"]) assert.deepEqual(await list(role),[]);
    for (const [role, entry] of [["manager2",legacy[0]],["finance2",legacy[1]]]) {
        const path = "/products/"+entry.uuid;
        await call(role,"GET",path,undefined,404);
        await call(role,"POST",path+"/reject",reject,409);
        await call(role,"POST",path+"/approve",role==="manager2"?{}:png,409);
    }
    assert.equal((await list(o)).length,0);
    await call(o,"PATCH","/products/"+legacy[0].uuid,item,409);
    await call(m,"POST","/products",item,403);
    const a = await create();
    assert.equal((await list(m)).length,1);
    assert.deepEqual(await list("manager2"),[]);
    await call(o,"PATCH",a,{...item,managerId:id("manager@example.org")},204);
    await call(m,"GET",a,undefined,404);
    await call("manager2","GET",a);
    await call(o,"PATCH",a,{...item,amount:4},204);
    assert.equal((await list(o))[0].amount,4);
    await call(o,"DELETE",a,undefined,204);
    assert.equal((await list(o)).length,0);
    const b = await create();
    await call(o,"POST",b+"/approve",{},403);
    await call(f,"POST",b+"/approve",png,409);
    await call(m,"POST",b+"/reject",{reason:" "},400);
    await call(m,"POST",b+"/reject",reject,204);
    assert.equal((await list(o))[0].reason,reject.reason);
    assert.equal((await list(f)).length,0);
    const c = await create();
    await call(m,"POST",c+"/approve",{},204);
    await call(o,"DELETE",c,undefined,409);
    await call(f,"POST",c+"/reject",{},400);
    await call(f,"POST",c+"/reject",reject,204);
    assert.equal((await call(o,"GET",c)).status,"rejected_finance");
    const d = await create();
    await call("manager2","GET",d,undefined,404);
    await call("manager2","POST",d+"/approve",{},409);
    await call(f,"GET",d,undefined,404);
    const race = () => call(m,"POST",d+"/approve",{},null);
    assert.deepEqual((await Promise.all([race(),race()])).sort(),[204,409]);
    await call("finance2","GET",d,undefined,404);
    await call("finance2","POST",d+"/reject",reject,409);
    await call(f,"POST",d+"/approve",{},400);
    await call(f,"POST",d+"/approve",Buffer.alloc(30),400);
    await call(f,"POST",d+"/approve",Buffer.alloc(5242881),413);
    await call(f,"POST",d+"/approve",png,204);
    await call("finance2","GET",d+"/proof",undefined,404);
    const final = await call(o,"GET",d);
    assert.ok(final.managerAt && final.financeAt);
    assert.equal(final.manager.name,people.find(p=>p.id===item.managerId).name);
    assert.equal(final.finance.name,people.find(p=>p.id===item.financeId).name);
    assert.deepEqual(await call(o,"GET",d+"/proof"),png);
    assert.equal((await call(m,"GET",d)).status,"approved");
    assert.equal((await list(m)).filter(r=>r.managerAt && r.status!=="rejected_manager").length,2);
    const old = await create();
    await db.query("UPDATE product SET status='pending_finance', \"financeId\"=NULL WHERE uuid=$1", {bind:[old.split("/").pop()]});
    await call(f,"GET",old,undefined,404);
    await call(o,"PATCH",old,{financeId:item.financeId},204);
    await call(o,"PATCH",old,{financeId:id("finance@example.org")},409);
    await call(f,"GET",old);
    assert.deepEqual(await list("finance2"),[]);
    console.log("Workflow OK");
} finally {
    app.kill();
    await db.close();
}
