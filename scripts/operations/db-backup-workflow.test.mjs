import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const workflow = readFileSync(
  new URL("../../.github/workflows/db-backup.yml", import.meta.url),
  "utf8",
);

test("uploads only the encrypted archive", () => {
  const upload = workflow.slice(workflow.indexOf("actions/upload-artifact"));
  assert.match(upload, /path: .*\*\.tar\.gpg\s*$/m);
  assert.doesNotMatch(upload, /\.sql|\.tar\s/);
  assert.match(workflow, /rm -f roles\.sql schema\.sql data\.sql backup\.tar/);
});

test("passes the passphrase through stdin, never as an argument", () => {
  assert.match(workflow, /--passphrase-fd 0/);
  assert.doesNotMatch(workflow, /--passphrase[ =]/);
  assert.match(workflow, /--symmetric --cipher-algo AES256/);
});

test("fails with an error when the passphrase secret is missing", () => {
  assert.match(workflow, /::error::Missing production environment value/);
  assert.ok(workflow.indexOf("DB_BACKUP_PASSPHRASE; do") > 0);
});

test("references only the expected secrets", () => {
  const secrets = [...workflow.matchAll(/secrets\.([A-Z_]+)/g)]
    .map((m) => m[1])
    .sort();
  assert.deepEqual(secrets, [
    "DB_BACKUP_PASSPHRASE",
    "SUPABASE_ACCESS_TOKEN",
    "SUPABASE_DB_PASSWORD",
  ]);
});

test("is scoped to main, the production environment and read-only permissions", () => {
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /environment: production/);
  assert.match(workflow, /permissions:\n {2}contents: read\n/);
  assert.match(workflow, /retention-days: 14/);
});
