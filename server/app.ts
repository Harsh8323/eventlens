import express from "express";
import cors from "cors";
import { type Db } from "mongodb";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { day, iso, summarize, type Hit } from "./analytics";
import { sample, steps } from "./demo";
import { installAuth, username } from "./auth";
import { mailDelivery, type Delivery } from "./mail";
import { quotas, throttle } from "./limits";

type Member = { username: string; role: "viewer" | "editor" };
type Project = {
  _id: string;
  name: string;
  steps: string[];
  owner?: string;
  members?: Member[];
};
function accessible(user: string) {
  return {
    $or: [{ owner: user }, { "members.username": user }, { _id: "demo" }],
  };
}
function present(p: Project, user: string) {
  const role =
    p.owner === user
      ? "owner"
      : (p.members?.find((m) => m.username === user)?.role ?? "viewer");
  return {
    _id: p._id,
    name: p.name,
    steps: p.steps,
    role,
    ...(role === "owner" ? { members: p.members ?? [] } : {}),
  };
}

export async function createApp(db: Db, seed = true,deliver:Delivery=mailDelivery(),limits=quotas()) {
  const events = db.collection<Hit>("events");
  const projects = db.collection<Project>("projects");
  await projects.createIndex({ owner: 1 });
  await projects.createIndex({ "members.username": 1 });
  await events.createIndex({ project: 1, at: 1, _id: 1 });
  await events.createIndex({ project: 1, name: 1, at: -1 });
  await events.createIndex({ project: 1, visitor: 1, at: 1 });
  if (seed && !(await projects.findOne({ _id: "demo" }))) {
    await events.deleteMany({ project: "demo" });
    await events.insertMany(sample());
    await projects.insertOne({ _id: "demo", name: "Portfolio Studio", steps });
  }
  const app = express();
  app.use("/api/track", cors({ methods: ["POST"],exposedHeaders:["Retry-After","RateLimit"] }));
  app.post("/api/track",throttle(limits.service,()=>"service"));
  app.use(express.json({ limit: "16kb" }));
  const id = z.string().min(1).max(120);
  const name = z.string().trim().min(1).max(80);
  const key = z
    .string()
    .regex(/^[a-zA-Z0-9_-]{1,60}$/)
    .refine((k) => !["__proto__", "constructor", "prototype"].includes(k));
  app.post("/api/track", (req, res,next) => {
    const hit = z
      .object({
        project: id,
        visitor: id,
        session: id,
        name,
        properties: z
          .record(key, z.union([z.string().max(512), z.number(), z.boolean()]))
          .default({}),
      })
      .parse(req.body);
    if (hit.project === "demo") return res.sendStatus(403);
    res.locals.hit=hit;
    next();
  },throttle(limits.project,(_,res)=>res.locals.hit.project),
    throttle(limits.visitor,(_,res)=>JSON.stringify([res.locals.hit.project,res.locals.hit.visitor])),
    async (_,res)=>{
    const hit=res.locals.hit;
    if (!(await projects.findOne({ _id: hit.project })))
      return res.sendStatus(404);
    await events.insertOne({ ...hit, at: new Date() });
    res.sendStatus(201);
  });
  const users = await installAuth(app, db,deliver);
  app.get("/api/projects", async (_, res) => {
    const user = res.locals.user;
    const list = await projects.find(accessible(user)).toArray();
    res.json(list.map((p) => present(p, user)));
  });
  app.post("/api/projects", async (req, res) => {
    const project = {
      _id: randomUUID(),
      owner: res.locals.user,
      members: [],
      name: name.parse(req.body.name),
      steps: ["page_view", "signup_completed"],
    };
    await projects.insertOne(project);
    res.status(201).json(present(project, res.locals.user));
  });
  app.put("/api/projects/:id/members", async (req, res) => {
    const user = res.locals.user;
    const owner = { _id: req.params.id, owner: user };
    if (!(await projects.findOne(owner))) return res.sendStatus(403);
    const { username: target, role } = z
      .object({ username, role: z.enum(["viewer", "editor", "remove"]) })
      .parse(req.body);
    if (target === user)
      return res.status(400).send("The owner cannot be changed.");
    if (
      role !== "remove" &&
      !(await users.findOne({ _id: target,verified:true }, { projection: { _id: 1 } }))
    )
      return res
        .status(404)
        .send("No verified account with that username.");
    // Replace just this membership atomically, preserving concurrent edits to others.
    const others = {
      $filter: {
        input: { $ifNull: ["$members", []] },
        as: "m",
        cond: { $ne: ["$$m.username", target] },
      },
    };
    const result = await projects.updateOne(owner, [
      {
        $set: {
          members: {
            $concatArrays: [
              others,
              role === "remove" ? [] : [{ username: target, role }],
            ],
          },
        },
      },
    ]);
    res.sendStatus(result.matchedCount ? 204 : 403);
  });
  app.put("/api/projects/:id", async (req, res) => {
    const steps = z.array(name).min(2).max(8).parse(req.body.steps);
    const result = await projects.updateOne(
      {
        _id: req.params.id,
        $or: [
          { owner: res.locals.user },
          {
            members: {
              $elemMatch: { username: res.locals.user, role: "editor" },
            },
          },
        ],
      },
      { $set: { steps } },
    );
    res.sendStatus(result.matchedCount ? 200 : 403);
  });
  app.get("/api/report", async (req, res) => {
    const q = z
      .object({
        project: id,
        start: z.iso.date(),
        end: z.iso.date(),
        key: key.optional(),
        value: z.string().optional(),
      })
      .parse(req.query);
    const project = await projects.findOne({
      _id: q.project,
      ...accessible(res.locals.user),
    });
    if (!project) return res.sendStatus(404);
    const start = Date.parse(q.start),
      end = Date.parse(q.end) + day;
    if (end <= start || end - start > 366 * day)
      return res.status(400).send("Choose 1 to 366 days");
    const filter = {
      project: q.project,
      ...(q.key
        ? {
            $expr: {
              $eq: [
                { $toString: "$properties." + q.key },
                { $literal: q.value ?? "" },
              ],
            },
          }
        : {}),
    };
    const [current, previous, recent, names] = await Promise.all([
      summarize(events, filter, start, end, project.steps),
      summarize(events, filter, start - (end - start), start, project.steps),
      events
        .find({ ...filter, at: { $gte: new Date(start), $lt: new Date(end) } })
        .sort({ at: -1, _id: -1 })
        .limit(100)
        .toArray(),
      events.distinct("name", { project: q.project }),
    ]);
    res.json({
      current,
      previous,
      recent,
      names,
      steps: project.steps,
      previousStart: iso(start - (end - start)),
    });
  });
  app.use(((err, _req, res, _next) => {
    if (err instanceof z.ZodError || err.status === 400 || err.status === 413)
      return res.status(err.status || 400).send("Invalid request");
    console.error(err);
    res.sendStatus(500);
  }) as express.ErrorRequestHandler);
  return app;
}
