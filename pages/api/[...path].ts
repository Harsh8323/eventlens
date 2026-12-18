import type { NextApiRequest, NextApiResponse } from "next";
import { MongoClient } from "mongodb";
import { createApp } from "../../server/app";

// Express owns body parsing and enforces the same size limits as the local API.
export const config = { api: { bodyParser: false, externalResolver: true } };

async function connect(uri: string) {
  const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 7000 });
  try {
    await client.connect();
    const db = client.db("eventlens");
    // Demo events are generated in the browser. Never seed synthetic hits here.
    await db.collection<{_id:string;name:string;steps:string[]}>("projects").updateOne(
      { _id: "demo" },
      { $setOnInsert: { name: "Portfolio Studio", steps: ["page_view", "signup_completed"] } },
      { upsert: true },
    );
    return await createApp(db, false);
  } catch (error) {
    await client.close();
    throw error;
  }
}

let application: ReturnType<typeof connect> | undefined;
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  const uri = process.env.MONGODB_URI;
  if (!uri || !process.env.SMTP_URL || !process.env.SMTP_FROM) {
    if (req.method === "GET" && req.url?.split("?")[0] === "/api/auth/session") {
      return res.json({ username: null, verified: false, localMail: false, demoOnly: true });
    }
    return res.status(503).json({ error: "Only the public demo is available." });
  }
  application ??= connect(uri).catch((error) => {
    application = undefined;
    throw error;
  });
  try {
    const app = await application;
    app(req, res);
  } catch {
    console.error("EventLens API initialization failed. Check database and mail settings.");
    res.status(503).send("The analytics service is temporarily unavailable.");
  }
}
