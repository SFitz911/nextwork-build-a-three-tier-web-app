// Local stand-in for API Gateway (Lambda proxy integration): GET /users?userId=1 -> handler(event)
import http from "node:http";
import { handler } from "./lambda/index.mjs";

const port = Number(process.env.PORT || 3000);
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (req.method === "OPTIONS") { res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET" }); return res.end(); }
  if (url.pathname !== "/users" || req.method !== "GET") { res.writeHead(404); return res.end(); }
  const event = { httpMethod: "GET", path: url.pathname, queryStringParameters: Object.fromEntries(url.searchParams) };
  const out = await handler(event);
  res.writeHead(out.statusCode, out.headers);
  res.end(out.body);
}).listen(port, () => console.log(`local API on http://localhost:${port}/users`));
