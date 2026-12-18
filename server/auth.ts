import type { Express, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { waitUntil } from "@vercel/functions";
import { parse } from "cookie";
import { randomBytes, createHash, timingSafeEqual, scrypt } from "node:crypto";
import { MongoServerError, type Db } from "mongodb";
import { z } from "zod";
import {validity,type Delivery} from "./mail";

const email=z.string().trim().toLowerCase().max(254).email();
const code=z.string().trim().toUpperCase().regex(/^[A-F0-9]{16}$/);
type Challenge={hash:string,expires:Date};
type Account={_id:string,salt:string,hash:string,email?:string,verified?:boolean,verify?:Challenge,reset?:Challenge};

export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_-]{3,32}$/);
const credentials = z.object({
  username,
  password: z.string().min(12).max(128),
});
const lifetime = 7 * 86400000;
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => {
        if (error) reject(error);
        else resolve(key);
      },
    );
  });
}

export async function installAuth(app: Express, db: Db,deliver:Delivery) {
  const users = db.collection<Account>("users");
  await users.createIndex({email:1},{unique:true,partialFilterExpression:{verified:true}});
  // Only the verified account owns the address. Pending signups cannot reserve it.
  async function sendCode(account:Account,purpose:"verify"|"reset"){
    if(!account.email)return;
    const value=randomBytes(8).toString("hex").toUpperCase();
    const challenge={hash:digest(value),expires:new Date(Date.now()+validity)};
    const result=await users.updateOne({_id:account._id,salt:account.salt,email:account.email,
      verified:purpose==="reset"?true:{$ne:true}},{$set:{[purpose]:challenge}});
    if(result.matchedCount)await deliver({to:account.email,username:account._id,purpose,code:value});
  }
  const sessions = db.collection<{
    _id: string;
    username: string;
    salt:string;
    expires: Date;
  }>("sessions");
  await sessions.createIndex({ expires: 1 }, { expireAfterSeconds: 0 });
  const options = {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.VERCEL === "1" || process.env.EVENTLENS_HTTPS === "1",
    path: "/",
  };
  const cookie = options.secure ? "__Host-eventlens" : "eventlens";
  const issue = async (res: Response, account: Account) => {
    const token = randomBytes(32).toString("hex");
    await sessions.insertOne({
      _id: digest(token),
      username: account._id,
      salt:account.salt,
      expires: new Date(Date.now() + lifetime),
    });
    res.cookie(cookie, token, { ...options, maxAge: lifetime });
    res.json({ username: account._id, verified:!!account.verified });
  };

  // The public SDK route is registered before this middleware.
  app.use("/api", async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      !["GET", "HEAD"].includes(req.method) &&
      (!req.is("application/json") ||
        req.get("X-EventLens") !== "dashboard" ||
        (req.get("Sec-Fetch-Site") &&
          req.get("Sec-Fetch-Site") !== "same-origin"))
    ) {
      return res.sendStatus(403);
    }
    const token = parse(req.headers.cookie ?? "")[cookie];
    if (token) {
      const session = await sessions.findOne({
        _id: digest(token),
        expires: { $gt: new Date() },
      });
      if(session?.salt){
        const account=await users.findOne({_id:session.username,salt:session.salt});
        if(account){res.locals.user=account._id;res.locals.account=account}
      }
    }
    next();
  });
  app.get("/api/auth/session", (_, res) =>{
    const account:Account|undefined=res.locals.account;
    res.json({username:account?._id??null,email:account?.email??null,verified:!!account?.verified,localMail:!process.env.SMTP_URL});
  });
  app.post("/api/auth/logout", async (req, res) => {
    const token = parse(req.headers.cookie ?? "")[cookie];
    if (token) await sessions.deleteOne({ _id: digest(token) });
    res.clearCookie(cookie, options).sendStatus(204);
  });

  const attempts = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) =>
      String(req.body?.username ?? "")
        .trim()
        .toLowerCase()
        .slice(0, 32),
    message: "Too many attempts. Try again in 15 minutes.",
  });
  const traffic = rateLimit({
    windowMs: 60000,
    limit: 60,
    keyGenerator: () => "local",
    message: "Please try again in a minute.",
  });
  const mailLimit=rateLimit({windowMs:15*60*1000,limit:5,keyGenerator:req=>
    typeof req.body?.email==="string"?req.body.email.trim().toLowerCase().slice(0,254):"invalid",
    message:"Too many requests. Try again in 15 minutes."});
  app.post("/api/auth/forgot",traffic,mailLimit,async(req,res)=>{
    const address=email.parse(req.body?.email);
    const deliverRecovery = async () => {
      const account=await users.findOne({email:address,verified:true});
      if(account)await sendCode(account,"reset");
    };
    const pending = deliverRecovery().catch(()=>console.error("Could not deliver recovery email. Check mail configuration."));
    if (process.env.VERCEL) waitUntil(pending);
    res.sendStatus(202);
  });
  app.post("/api/auth/reset",traffic,async(req,res)=>{
    const values=z.object({email,code,password:credentials.shape.password}).parse(req.body);
    const match={email:values.email,verified:true,"reset.hash":digest(values.code),"reset.expires":{$gt:new Date()}};
    const account=await users.findOne(match);
    const invalid=()=>res.status(400).send("Invalid or expired code. Request a new one.");
    if(!account)return invalid();
    const salt=randomBytes(16).toString("hex");
    const hash=(await derive(values.password,salt)).toString("hex");
    const updated=await users.updateOne({...match,"reset.expires":{$gt:new Date()},salt:account.salt},
      {$set:{salt,hash},$unset:{reset:""}});
    if(!updated.matchedCount)return invalid();
    await sessions.deleteMany({username:account._id,salt:account.salt});
    res.sendStatus(204);
  });
  app.post(
    ["/api/auth/register", "/api/auth/login"],
    traffic,
    attempts,
    (req,res,next)=>req.path.toLowerCase().includes("register")?mailLimit(req,res,next):next(),
    async (req, res) => {
      if (res.locals.user)
        return res.status(409).send("Sign out before switching accounts.");
      const parsed = credentials.safeParse(req.body);
      if (!parsed.success)
        return res
          .status(400)
          .send(
            "Use a 3–32 character username and a 12–128 character password.",
          );
      const { username: user, password } = parsed.data;
      if (req.path.toLowerCase().replace(/\/$/, "") === "/api/auth/register") {
        const address=email.parse(req.body.email);
        const salt = randomBytes(16).toString("hex");
        const hash = (await derive(password, salt)).toString("hex");
        const account={ _id: user, salt, hash,email:address,verified:false };
        try {
          await users.insertOne(account);
        } catch (error) {
          if (error instanceof MongoServerError && error.code === 11000)
            return res.status(409).send("Username already taken.");
          throw error;
        }
        await sendCode(account,"verify").catch(()=>console.error("Verification delivery failed. Use resend."));
        await issue(res,account);
      } else {
        const account = await users.findOne({ _id: user });
        const hash = await derive(
          password,
          account?.salt ?? randomBytes(16).toString("hex"),
        );
        if (
          !account ||
          !timingSafeEqual(hash, Buffer.from(account.hash, "hex"))
        )
          return res.status(401).send("Incorrect username or password.");
        await issue(res,account);
      }
    },
  );
  app.use("/api", (req,res,next) => {
    if (
      !res.locals.user ||
      (req.get("X-Account") && req.get("X-Account") !== res.locals.user)
    )
      return res.sendStatus(401);
    next();
  });
  app.post("/api/auth/resend",traffic,mailLimit,async(req,res)=>{
    const account:Account=res.locals.account;
    if(account.verified)return res.sendStatus(409);
    const address=email.parse(req.body?.email);
    const result=await users.updateOne({_id:account._id,verified:{$ne:true},salt:account.salt},
      {$set:{email:address},$unset:{verify:""}});
    if(!result.matchedCount)return res.sendStatus(409);
    try{await sendCode({...account,email:address},"verify")}
    catch{return res.status(503).send("Mail unavailable. Try sending again later.")}
    res.sendStatus(204);
  });
  app.post("/api/auth/verify",traffic,async(req,res)=>{
    const account:Account=res.locals.account;
    const value=code.safeParse(req.body?.code);
    if(!value.success||!account.email)return res.status(400).send("Enter the 16-character verification code.");
    try{
      const result=await users.updateOne({_id:account._id,email:account.email,verified:{$ne:true},
        "verify.hash":digest(value.data),"verify.expires":{$gt:new Date()}},
        {$set:{verified:true},$unset:{verify:""}});
      if(!result.matchedCount)return res.status(400).send("Invalid or expired code. Request a new one.");
    }catch(error){
      if(error instanceof MongoServerError && error.code===11000)return res.status(409).send("Email already verified on another account. Use a different address.");
      throw error;
    }
    res.sendStatus(204);
  });
  app.use("/api",(_,res,next)=>{
    if(!res.locals.account.verified)return res.status(403).send("Verify your email first.");
    next();
  });
  return users;
}
