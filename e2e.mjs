// End-to-end: browser-side fetchUser() -> local API (API Gateway stand-in) -> Lambda -> DynamoDB (mock)
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
const require = createRequire(import.meta.url);
globalThis.window = { API_URL: "http://localhost:3918/users" };
const { fetchUser } = require("./site/script.js");
const api = spawn("node", ["local-api.mjs"], { env: { ...process.env, PORT: "3918" }, stdio: "inherit" });
try {
  let user;
  for (let i = 0; i < 50; i++) { try { user = await fetchUser("1"); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
  assert.equal(user.name, "Test User");
  console.log("PASS: frontend fetchUser('1') ->", JSON.stringify(user));
  await assert.rejects(fetchUser("404"), /No user data found/);
  console.log("PASS: frontend surfaces the API's 404 message");
} finally { api.kill(); }
