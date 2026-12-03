"""Assertions run against the mocked AWS account after `terraform apply` (see local-test.sh)."""
import json
import os

import boto3

EP = os.environ.get("AWS_ENDPOINT_URL")  # unset = real AWS
OUT = {k: v["value"] for k, v in json.load(open(os.environ["TF_OUTPUTS"])).items()}
ec2 = boto3.client("ec2", endpoint_url=EP)
s3 = boto3.client("s3", endpoint_url=EP)
iam = boto3.client("iam", endpoint_url=EP)
PASSED = []


def check(name, cond, detail=""):
    if not cond:
        raise SystemExit(f"FAIL: {name} {detail}")
    PASSED.append(name)
    print(f"PASS: {name}" + (f" ({detail})" if detail else ""))

lam = boto3.client("lambda", endpoint_url=EP)
fn = lam.get_function(FunctionName=OUT["function_name"])["Configuration"]
check("Lambda deployed with nodejs20.x runtime", fn["Runtime"] == "nodejs20.x" and fn["Handler"] == "index.handler")
pol = iam.get_role_policy(RoleName=OUT["role_name"], PolicyName="UserDataGetItemOnly")["PolicyDocument"]["Statement"][0]
check("inline policy: only dynamodb:GetItem on the UserData table", pol["Action"] == ["dynamodb:GetItem"] and pol["Resource"] == OUT["table_arn"])
import subprocess
r = subprocess.run(["node", "lambda/test.mjs"], capture_output=True, text=True, env={**os.environ, **({"AWS_ENDPOINT_URL": EP} if EP else {})})
print(r.stdout.strip()); print(r.stderr.strip()[-500:])
check("Node.js handler tests pass against the mocked DynamoDB", r.returncode == 0)

apigw = boto3.client("apigateway", endpoint_url=EP)
res = {r["path"]: r for r in apigw.get_resources(restApiId=OUT["api_id"])["items"]}
check("API has /users resource with GET", "/users" in res and "GET" in res["/users"].get("resourceMethods", {}))
integ = apigw.get_integration(restApiId=OUT["api_id"], resourceId=res["/users"]["id"], httpMethod="GET")
check("GET /users uses Lambda proxy integration", integ["type"] == "AWS_PROXY" and OUT["function_name"] in integ["uri"])
check("deployed to the prod stage", apigw.get_stage(restApiId=OUT["api_id"], stageName="prod")["stageName"] == "prod")

import json as _j
if OUT.get("distribution_id"):
    cf = boto3.client("cloudfront", endpoint_url=EP)
    d = cf.get_distribution(Id=OUT["distribution_id"])["Distribution"]["DistributionConfig"]
    check("CloudFront serves index.html by default", d["DefaultRootObject"] == "index.html")
    check("viewers are redirected to HTTPS", d["DefaultCacheBehavior"]["ViewerProtocolPolicy"] == "redirect-to-https")
    check("origin is the S3 bucket via OAC", OUT["bucket"] in d["Origins"]["Items"][0]["DomainName"] and d["Origins"]["Items"][0].get("OriginAccessControlId"))
    pab = s3.get_public_access_block(Bucket=OUT["bucket"])["PublicAccessBlockConfiguration"]
    check("bucket blocks all public access", all(pab.values()))
    pol = _j.loads(s3.get_bucket_policy(Bucket=OUT["bucket"])["Policy"])["Statement"][0]
    check("bucket policy: only this distribution may GetObject", pol["Principal"]["Service"] == "cloudfront.amazonaws.com" and pol["Condition"]["StringEquals"]["AWS:SourceArn"] == OUT["distribution_arn"])
else:
    print("SKIP: CloudFront checks (no distribution in this run; see README for why)")
keys = sorted(o["Key"] for o in s3.list_objects_v2(Bucket=OUT["bucket"])["Contents"])
check("website files uploaded", keys == ["config.js", "index.html", "script.js", "style.css"], str(keys))

r = subprocess.run(["node", "e2e.mjs"], capture_output=True, text=True, env={**os.environ, **({"AWS_ENDPOINT_URL": EP} if EP else {})})
print(r.stdout.strip()); print(r.stderr.strip()[-800:])
check("end-to-end: frontend -> API -> Lambda -> DynamoDB", r.returncode == 0)

print(f"ALL {len(PASSED)} CHECKS PASSED")
