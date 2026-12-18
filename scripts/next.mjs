import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";

// Next.js resolves its own modules through the physical path. Keep the project
// root on the same drive when the workspace is a Windows directory junction.
process.chdir(realpathSync.native(process.cwd()));
if (["dev", "start"].includes(process.argv[2])) {
  // The first MongoDB launch may include a binary download. Concurrently
  // stops this process if the API fails, including a port conflict.
  console.log("Waiting for the EventLens API and MongoDB...");
  while (true) {
    try {
      const response = await fetch("http://127.0.0.1:43127/api/auth/session", {
        signal: AbortSignal.timeout(3000),
      });
      if (response.ok && (await response.json()).username === null) break;
    } catch {
      // The API binds its socket only after preparing the database.
    }
    await delay(500);
  }
}
createRequire(import.meta.url)("next/dist/bin/next");

