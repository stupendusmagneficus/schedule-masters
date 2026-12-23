// biome-ignore-all lint/suspicious/noUndeclaredEnvVars: standalone opt-in test, not a Turbo task.
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "../../packages/api/src/supabase.integration.helpers";

test("master opens a closed day from the booking form and books it", async ({
  page: masterPage,
}) => {
  test.setTimeout(60_000);
  const url = process.env.SUPABASE_URL as string;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY as string;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
  const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
  const workspaceId = randomUUID();
  const serviceId = randomUUID();
  const slug = `closed-day-${randomUUID()}`;
  const timezone = "Europe/Prague";
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  let userId: string | undefined;

  try {
    expect(
      (
        await admin.from("workspaces").insert({
          id: workspaceId,
          name: "Closed Day Test Studio",
          slug,
          timezone,
        })
      ).error,
    ).toBeNull();
    const owner = await createAuthenticatedTestUser({
      admin,
      url,
      publishableKey,
      email: `${slug}@example.test`,
      password: `Test-${slug}!`,
    });
    userId = owner.user.id;
    expect(
      (
        await admin.from("workspace_members").insert({
          workspace_id: workspaceId,
          user_id: userId,
          role: "owner",
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await admin.from("services").insert({
          id: serviceId,
          workspace_id: workspaceId,
          name: "Fixture service",
          duration_minutes: 60,
          price_amount: 500,
        })
      ).error,
    ).toBeNull();
    expect(
      (
        await admin.from("availability_rules").insert({
          workspace_id: workspaceId,
          // The only working weekday is today, so today is a day off.
          day_of_week: (new Date(`${today}T12:00:00Z`).getUTCDay() % 7) + 1,
          start_local_time: "10:00",
          end_local_time: "14:00",
          valid_from: today,
        })
      ).error,
    ).toBeNull();

    await masterPage.addInitScript(() =>
      localStorage.setItem("schedule-masters.locale", "en"),
    );
    await masterPage.goto("http://127.0.0.1:19057/");
    await masterPage
      .getByRole("button", {
        name: "Already have an account? Sign in",
        exact: true,
      })
      .click();
    await masterPage
      .getByRole("textbox", { name: "Email", exact: true })
      .fill(`${slug}@example.test`);
    await masterPage
      .getByRole("textbox", { name: "Password", exact: true })
      .fill(`Test-${slug}!`);
    await masterPage
      .getByRole("button", { name: "Sign in", exact: true })
      .click();
    await masterPage
      .getByRole("button", { name: "New booking", exact: true })
      .click();
    await masterPage
      .getByRole("textbox", { name: "Customer name *", exact: true })
      .fill("Closed day customer");
    await masterPage
      .getByRole("button", { name: "Continue", exact: true })
      .click();
    await masterPage.getByText("Fixture service").first().click();

    const notice = masterPage.getByTestId("closed-day-notice");
    await expect(notice.getByText("This day is closed")).toBeVisible();
    await expect(notice.getByLabel("Work starts")).toHaveValue("10:00");
    await expect(notice.getByLabel("Work ends")).toHaveValue("14:00");
    await masterPage
      .getByRole("button", { name: "Open the day", exact: true })
      .click();

    await masterPage.getByRole("button", { name: /^11:00/ }).click();
    await expect(notice).toHaveCount(0);
    await masterPage
      .getByRole("button", { name: "Continue", exact: true })
      .click();
    await masterPage
      .getByRole("button", { name: "Create booking", exact: true })
      .click();
    await expect(
      masterPage
        .getByText("Booking created", { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();

    const stored = await admin
      .from("appointments")
      .select("id")
      .eq("workspace_id", workspaceId);
    expect(stored.data).toHaveLength(1);
    const override = await admin
      .from("availability_date_overrides")
      .select("override_kind, start_local_time, end_local_time")
      .eq("workspace_id", workspaceId)
      .eq("work_date", today)
      .single();
    expect(override.data).toEqual({
      end_local_time: "14:00:00",
      override_kind: "modified",
      start_local_time: "10:00:00",
    });
  } finally {
    await admin.from("workspaces").delete().eq("id", workspaceId);
    if (userId) await admin.auth.admin.deleteUser(userId);
  }
});
