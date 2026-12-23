// biome-ignore-all lint/suspicious/noUndeclaredEnvVars: standalone opt-in test, not a Turbo task.
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "../../packages/api/src/supabase.integration.helpers";
import { formatCurrency } from "../../packages/i18n/src/index";

test("master records a payment and sees it in Finances", async ({
  page: masterPage,
}) => {
  test.setTimeout(60_000);
  const url = process.env.SUPABASE_URL as string;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY as string;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
  const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
  const workspaceId = randomUUID();
  const customerId = randomUUID();
  const slug = `payment-${randomUUID()}`;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  let userId: string | undefined;

  try {
    const workspace = await admin.from("workspaces").insert({
      id: workspaceId,
      name: "Payment Test Studio",
      slug,
      timezone: "Europe/Prague",
    });
    expect(workspace.error).toBeNull();

    const owner = await createAuthenticatedTestUser({
      admin,
      url,
      publishableKey,
      email: `${slug}@example.test`,
      password: `Test-${slug}!`,
    });
    userId = owner.user.id;
    const member = await admin.from("workspace_members").insert({
      workspace_id: workspaceId,
      user_id: userId,
      role: "owner",
    });
    expect(member.error).toBeNull();

    const customer = await admin.from("customers").insert({
      id: customerId,
      workspace_id: workspaceId,
      name: "Payment customer",
    });
    expect(customer.error).toBeNull();
    const workingHours = await admin.from("availability_rules").insert({
      workspace_id: workspaceId,
      day_of_week: new Date(`${today}T12:00:00Z`).getUTCDay() || 7,
      start_local_time: "00:00",
      end_local_time: "23:45",
      valid_from: today,
    });
    expect(workingHours.error).toBeNull();

    // A visit can be closed only once it has started: put it just before now,
    // but never before today's midnight in Prague so it stays on today's grid.
    const pragueOffset =
      new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Prague",
        timeZoneName: "shortOffset",
      })
        .formatToParts(new Date())
        .find((part) => part.type === "timeZoneName")
        ?.value.replace("GMT", "") ?? "+1";
    const pragueMidnight = new Date(
      `${today}T00:00:00${pragueOffset.startsWith("-") ? "-" : "+"}${pragueOffset
        .replace(/^[+-]/, "")
        .padStart(2, "0")}:00`,
    );
    const start = new Date(
      Math.max(
        Math.floor((Date.now() - 30 * 60_000) / (15 * 60_000)) * 15 * 60_000,
        pragueMidnight.getTime(),
      ),
    );
    const startsAt = start.toISOString();
    const endsAt = new Date(start.getTime() + 60 * 60_000).toISOString();
    const added = await admin.from("services").insert({
      workspace_id: workspaceId,
      name: "Added service",
      currency: "CZK",
      duration_minutes: 30,
      price_amount: 300,
    });
    expect(added.error).toBeNull();
    const appointment = await admin.from("appointments").insert({
      workspace_id: workspaceId,
      customer_id: customerId,
      service_name_snapshot: "Fixture service",
      duration_minutes_snapshot: 60,
      price_amount_snapshot: 500,
      paid_amount: 0,
      currency_snapshot: "CZK",
      starts_at: startsAt,
      ends_at: endsAt,
      occupied_range: `[${startsAt},${endsAt})`,
      status: "confirmed",
      source: "master_created",
    });
    expect(appointment.error).toBeNull();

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
      .getByRole("tab", { name: "Calendar", exact: true })
      .click();
    await masterPage.getByRole("button", { name: /Payment customer/ }).click();
    await masterPage
      .getByRole("button", { name: "Visit done", exact: true })
      .click();
    // Leaving the payment step must not complete the visit.
    await masterPage
      .getByRole("button", { name: "Back to the booking", exact: true })
      .click();
    await masterPage
      .getByRole("button", { name: "Visit done", exact: true })
      .click();
    // One more service was done on the spot, the client leaves a tip of 50 and
    // pays 625 in total instead of 850: the rest is a discount, not a debt.
    await masterPage
      .getByRole("button", { name: "Add service", exact: true })
      .click();
    await masterPage.getByRole("button", { name: /Added service/ }).click();
    await masterPage.getByRole("button", { name: "Done", exact: true }).click();
    await masterPage
      .getByRole("textbox", { name: "Tip", exact: true })
      .fill("50");
    const total = masterPage.getByRole("textbox", {
      name: "To pay",
      exact: true,
    });
    await expect(total).toHaveValue("850");
    const paymentAmount = 625;
    await total.fill(String(paymentAmount));
    await masterPage.getByRole("radio", { name: "Cash", exact: true }).click();
    const [payment] = await Promise.all([
      masterPage.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
          "/rest/v1/rpc/checkout_master_appointment",
      ),
      masterPage
        .getByRole("button", { name: "Accept payment", exact: true })
        .click(),
    ]);
    expect(payment.ok()).toBe(true);
    expect(await payment.json()).toMatchObject({
      paidAmount: paymentAmount,
      payment: { amount: paymentAmount, method: "cash", tipAmount: 50 },
      listPriceAmount: 800,
      priceAmount: 575,
      serviceName: "Fixture service + Added service",
    });
    // The last step confirms the closed visit; the details list the payment.
    await expect(
      masterPage.getByText("Visit completed", { exact: true }),
    ).toBeVisible();
    await masterPage
      .getByRole("button", { name: "Back to the booking", exact: true })
      .click();
    // The details stay open and list the payment with its method.
    const paidAmount = formatCurrency(paymentAmount, "en", "CZK");
    await expect(
      masterPage
        .getByText(`${paidAmount} · Cash`, { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    await masterPage
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await expect(masterPage.getByRole("dialog")).toHaveCount(0);

    const [updatedFinance] = await Promise.all([
      masterPage.waitForResponse(
        (response) =>
          new URL(response.url()).pathname ===
          "/rest/v1/rpc/get_master_finance_report",
      ),
      masterPage.getByRole("tab", { name: "Finances", exact: true }).click(),
    ]);
    expect(updatedFinance.ok()).toBe(true);
    expect(await updatedFinance.json()).toMatchObject({
      completedCount: 1,
      paidByCurrency: { CZK: paymentAmount },
    });
    await expect(
      masterPage
        .getByText(paidAmount, { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
  } finally {
    await admin.from("workspaces").delete().eq("id", workspaceId);
    if (userId) await admin.auth.admin.deleteUser(userId);
  }
});
