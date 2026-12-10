import test from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { moduleOutputAt, localSource, outputIn, joinPath } = await import(join(dirname(fileURLToPath(import.meta.url)), "../mods/code/tofu.js"));

test("the output of a module reference is found from the cursor on it or after it", () => {
  const line = "  arn = module.aws_accounts.management.account_arn[0]";
  assert.equal(moduleOutputAt(line, line.indexOf("module.")), null);
  assert.equal(moduleOutputAt(line, line.indexOf("aws_accounts")), null);
  for (const at of [line.indexOf("management"), line.indexOf("account_arn"), line.length]) {
    assert.deepEqual(moduleOutputAt(line, at), { module: "aws_accounts", output: "management" });
  }
  assert.equal(moduleOutputAt("  x = var.module.a", 12), null);
  assert.equal(moduleOutputAt("  x = module.a", 13), null);
});

test("a module block's local source, and nothing for another block or a remote source", () => {
  const block = 'module "aws_accounts" {\n  source = "../../modules/aws-accounts"\n  self   = "x"\n}';
  assert.equal(localSource(block, "aws_accounts"), "../../modules/aws-accounts");
  assert.equal(localSource(block, "other"), null);
  assert.equal(localSource('module "vpc" {\n  source  = "terraform-aws-modules/vpc/aws"\n}', "vpc"), null);
  assert.equal(localSource('module "a" {\n  source = "./a"\n}', "a"), "./a");
  assert.equal(localSource('resource "x" "a" {\n  source = "./a"\n}', "a"), null);
});

test("an output's name is found where it is declared", () => {
  const text = 'output "other" {\n  value = 1\n}\n\noutput "management" {\n  value = local.x\n}\n';
  assert.deepEqual(outputIn(text, "management"), { line: 4, character: 8 });
  assert.equal(outputIn(text, "manage"), null);
  assert.equal(outputIn('# output "management" {', "management"), null);
});

test("a relative source is joined to the folder of the file that calls it", () => {
  assert.equal(joinPath("/r/envs/prod", "../../modules/a"), "/r/modules/a");
  assert.equal(joinPath("/r/envs/prod", "./b/"), "/r/envs/prod/b");
});
