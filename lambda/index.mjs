// Logic-tier Lambda (Node.js 20, AWS SDK v3): GET /users?userId=1 -> item from the UserData table.
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand } from "@aws-sdk/lib-dynamodb";

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({ region: process.env.AWS_REGION || "us-east-1" }));
const TABLE = process.env.TABLE_NAME || "UserData";
const CORS = { "Access-Control-Allow-Origin": process.env.ALLOWED_ORIGIN || "*", "Content-Type": "application/json" };

export async function handler(event) {
  const userId = event?.queryStringParameters?.userId;
  if (!userId) {
    return { statusCode: 400, headers: CORS, body: JSON.stringify({ message: "userId query parameter is required" }) };
  }
  try {
    const { Item } = await ddb.send(new GetCommand({ TableName: TABLE, Key: { userId: String(userId) } }));
    if (Item) return { statusCode: 200, headers: CORS, body: JSON.stringify(Item) };
    return { statusCode: 404, headers: CORS, body: JSON.stringify({ message: "No user data found" }) };
  } catch (err) {
    console.error("Unable to retrieve data:", err);
    return { statusCode: 500, headers: CORS, body: JSON.stringify({ message: "Failed to retrieve user data" }) };
  }
}
