#!/usr/bin/env bash
# Real-AWS evidence: the live API Gateway URL (logic tier -> data tier), and the frontend's own
# fetchUser() (site/script.js) calling that live URL.
set -u
URL=$(jq -r .invoke_url.value $TF_OUTPUTS)
aws dynamodb put-item --table-name UserData --item '{"userId":{"S":"1"},"name":{"S":"Test User"},"email":{"S":"test@example.com"}}'
sleep 20   # let the new stage deployment + IAM policy propagate
for q in "?userId=1" "?userId=404" ""; do echo "\$ curl '$URL$q'"; curl -s -w "  [HTTP %{http_code}]\n" "$URL$q"; done
echo "--- frontend script.js fetchUser() against the LIVE API"
API_URL="$URL" node --input-type=module -e '
import { createRequire } from "node:module"; const require = createRequire(process.cwd() + "/x.js");
globalThis.window = { API_URL: process.env.API_URL };
const { fetchUser } = require("./site/script.js");
console.log("fetchUser(\"1\") ->", JSON.stringify(await fetchUser("1")));
try { await fetchUser("404"); } catch (e) { console.log("fetchUser(\"404\") -> error:", e.message); }'
echo "--- presentation tier files in the (private) S3 bucket"
aws s3 ls s3://$(jq -r .bucket.value $TF_OUTPUTS)/
