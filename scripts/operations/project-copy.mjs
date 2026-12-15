// Helpers for the one-off copy of the pilot database into the production
// project (.github/workflows/copy-project-data.yml). Pure functions are
// exported for tests; the CLI at the bottom is what the workflow calls.
import { readFileSync } from "node:fs";

const PILOT_REF = "jakksxrebisudkecednm";

// Auth tables that only hold sessions, one-off tokens or logs. Sessions are
// signed with the source project's keys and are useless in the target, so
// every user signs in again once; passwords live in auth.users and are kept.
export const EXCLUDED_AUTH_TABLES = [
  "auth.sessions",
  "auth.refresh_tokens",
  "auth.mfa_amr_claims",
  "auth.flow_state",
  "auth.one_time_tokens",
  "auth.audit_log_entries",
];

/** Qualified table names that a `supabase db dump --use-copy` file loads. */
export function tablesInDump(sql) {
  const tables = new Set();
  for (const match of sql.matchAll(
    /^COPY "([^"]+)"\."([^"]+)"(?: \(|\s+FROM)/gm,
  )) {
    tables.add(`${match[1]}.${match[2]}`);
  }
  return [...tables].sort();
}

function quoteQualified(name) {
  const [schema, table] = name.split(".");
  return `"${schema.replaceAll('"', '""')}"."${table.replaceAll('"', '""')}"`;
}

/** Empties exactly the tables the dump reloads (rows seeded by migrations included). */
export function truncateStatement(tables) {
  if (tables.length === 0) throw new Error("The dump contains no table data");
  return `truncate table ${tables.map(quoteQualified).join(", ")} cascade;`;
}

/** Row-count differences for every table the source reported. */
export function compareCounts(source, target) {
  return Object.keys(source)
    .sort()
    .filter((table) => source[table] !== (target[table] ?? null))
    .map(
      (table) =>
        `${table}: source ${source[table]}, target ${target[table] ?? "missing"}`,
    );
}

/** Session-mode pooler URL (port 5432) with the database password filled in. */
export function sessionPoolerUrl(poolerUrl, password) {
  if (!password) throw new Error("SUPABASE_DB_PASSWORD is required");
  const url = new URL(poolerUrl.trim());
  if (!/^postgres(ql)?:$/.test(url.protocol))
    throw new Error("Unexpected pooler URL protocol");
  url.password = encodeURIComponent(password);
  url.port = "5432";
  return url.toString();
}

/** Refuses to write into the pilot project or a project other than the one named on dispatch. */
export function assertCopyTarget({ targetRef, confirmedRef }) {
  if (!/^[a-z]{20}$/.test(targetRef ?? ""))
    throw new Error("Invalid production project ref");
  if (targetRef === PILOT_REF)
    throw new Error("The copy target must not be the pilot project");
  if (confirmedRef !== targetRef)
    throw new Error(
      "The confirmed project ref does not match the production environment",
    );
}

function run([command, ...args]) {
  switch (command) {
    case "truncate-sql":
      return truncateStatement(tablesInDump(readFileSync(args[0], "utf8")));
    case "db-url":
      return sessionPoolerUrl(
        readFileSync("supabase/.temp/pooler-url", "utf8"),
        process.env.SUPABASE_DB_PASSWORD,
      );
    case "exclude-list":
      return EXCLUDED_AUTH_TABLES.join(",");
    case "check-target":
      assertCopyTarget({
        targetRef: process.env.SUPABASE_PROJECT_REF,
        confirmedRef: process.env.CONFIRMED_PROJECT_REF,
      });
      return "Copy target confirmed";
    case "compare": {
      const source = JSON.parse(readFileSync(args[0], "utf8"));
      const target = JSON.parse(readFileSync(args[1], "utf8"));
      const differences = compareCounts(source, target);
      if (differences.length > 0)
        throw new Error(`Row counts differ:\n${differences.join("\n")}`);
      return `Row counts match for ${Object.keys(source).length} tables`;
    }
    default:
      throw new Error(`Unknown command: ${command}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    console.log(run(process.argv.slice(2)));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
