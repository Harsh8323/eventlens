import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { mkdirSync } from "node:fs";
import { createApp } from "./app";
import { once } from "node:events";
async function main() {
  let uri = process.env.MONGODB_URI;
  if (!uri) {
    mkdirSync(".data", { recursive: true });
    const local = await MongoMemoryServer.create({
      binary: { version: "8.0.12" },
      instance: { dbPath: ".data", launchTimeout: 90000, storageEngine: "wiredTiger" },
    });
    uri = local.getUri();
  }
  const client = await new MongoClient(uri).connect();
  const app = await createApp(client.db("eventlens"));
  const server = app.listen(43127, "127.0.0.1");
  await once(server, "listening");
  console.log("EventLens API ready");
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});

