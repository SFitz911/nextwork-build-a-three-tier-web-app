// Seeds UserData in the mock, then exercises the handler like API Gateway would.
import assert from "node:assert/strict";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { handler } from "./index.mjs";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
await ddb.send(new PutCommand({ TableName: "UserData", Item: { userId: "1", name: "Test User", email: "test@example.com" } }));

let r = await handler({ queryStringParameters: { userId: "1" } });
assert.equal(r.statusCode, 200); assert.equal(JSON.parse(r.body).name, "Test User");
assert.equal(r.headers["Access-Control-Allow-Origin"], "*");
console.log("PASS: GET /users?userId=1 -> 200", r.body);
r = await handler({ queryStringParameters: { userId: "999" } });
assert.equal(r.statusCode, 404); console.log("PASS: unknown user -> 404");
r = await handler({ queryStringParameters: null });
assert.equal(r.statusCode, 400); console.log("PASS: missing userId -> 400");
