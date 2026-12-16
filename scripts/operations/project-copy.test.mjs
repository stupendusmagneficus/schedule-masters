import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  assertCopyTarget,
  compareCounts,
  sessionPoolerUrl,
  tablesInDump,
  truncateStatement,
} from "./project-copy.mjs";

const workflow = readFileSync(
  new URL("../../.github/workflows/copy-project-data.yml", import.meta.url),
  "utf8",
);

test("finds the tables a data-only dump loads", () => {
  const dump = [
    "SET session_replication_role = replica;",
    'COPY "auth"."users" ("id", "email") FROM stdin;',
    "1\ta@example.com",
    "\\.",
    'COPY "public"."workspaces" ("id") FROM stdin;',
    'COPY "public"."workspaces" ("id") FROM stdin;',
    '-- COPY "public"."ignored" ("id") FROM stdin;',
  ].join("\n");
  assert.deepEqual(tablesInDump(dump), ["auth.users", "public.workspaces"]);
});

test("truncates exactly the dumped tables, quoted", () => {
  assert.equal(
    truncateStatement(["auth.users", "public.workspaces"]),
    'truncate table "auth"."users", "public"."workspaces" cascade;',
  );
  assert.throws(() => truncateStatement([]), /no table data/);
});

test("reports tables whose counts differ or are missing", () => {
  assert.deepEqual(
    compareCounts(
      { "public.a": 2, "public.b": 0, "auth.users": 3 },
      { "public.a": 2, "auth.users": 4, "public.extra": 9 },
    ),
    ["auth.users: source 3, target 4", "public.b: source 0, target missing"],
  );
  assert.deepEqual(compareCounts({ "public.a": 1 }, { "public.a": 1 }), []);
});

test("builds a session-mode pooler URL with an encoded password", () => {
  const url = sessionPoolerUrl(
    "postgresql://postgres.abcdefghijklmnopqrst@aws-0-eu-central-1.pooler.supabase.com:6543/postgres\n",
    "p@ss/word",
  );
  assert.equal(
    url,
    "postgresql://postgres.abcdefghijklmnopqrst:p%40ss%2Fword@aws-0-eu-central-1.pooler.supabase.com:5432/postgres",
  );
  assert.throws(() => sessionPoolerUrl("postgresql://x@h/db", ""), /required/);
});

test("never writes into the pilot project or an unconfirmed project", () => {
  assert.throws(
    () =>
      assertCopyTarget({
        targetRef: "jakksxrebisudkecednm",
        confirmedRef: "jakksxrebisudkecednm",
      }),
    /must not be the pilot/,
  );
  assert.throws(
    () =>
      assertCopyTarget({
        targetRef: "fxmqprixzdxmtfsnrvge",
        confirmedRef: "abcdefghijklmnopqrst",
      }),
    /does not match/,
  );
  assert.doesNotThrow(() =>
    assertCopyTarget({
      targetRef: "fxmqprixzdxmtfsnrvge",
      confirmedRef: "fxmqprixzdxmtfsnrvge",
    }),
  );
});

test("workflow reads from pilot, writes to production, from main only", () => {
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main'/g);
  assert.match(workflow, /environment: pilot/);
  assert.match(workflow, /environment: production/);
  assert.ok(
    workflow.indexOf("environment: pilot") <
      workflow.indexOf("environment: production"),
  );
});

test("workflow uploads only the encrypted dump and passes the passphrase on stdin", () => {
  const upload = workflow.slice(
    workflow.indexOf("actions/upload-artifact"),
    workflow.indexOf("restore:"),
  );
  assert.match(upload, /\.sql\.gpg/);
  assert.doesNotMatch(upload, /data\.sql\s*$/m);
  assert.match(workflow, /--passphrase-fd 0/);
  assert.doesNotMatch(workflow, /--passphrase[ =]/);
});

test("workflow refuses to overwrite a target that already has workspaces unless asked", () => {
  assert.match(workflow, /inputs\.overwrite/);
  assert.match(workflow, /already has .* workspaces/);
});

test("workflow stops when EET certificates sit in pilot Vault", () => {
  assert.match(workflow, /certificate_secret_id is not null/);
  assert.match(workflow, /EET certificate\(s\) are stored in pilot Vault/);
});
