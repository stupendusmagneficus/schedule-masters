// biome-ignore-all lint/suspicious/noUndeclaredEnvVars: standalone opt-in test, not a Turbo task.
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createSupabaseClient } from "../../packages/api/src/supabase/client";
import {
  createAuthenticatedTestUser,
  createSupabaseAdminTestClient,
} from "../../packages/api/src/supabase.integration.helpers";
import { formatCurrency } from "../../packages/i18n/src/index";

test("master manages bookings and a working day with a real backend", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const url = process.env.SUPABASE_URL as string;
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY as string;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY as string;
  const admin = createSupabaseAdminTestClient({ url, serviceRoleKey });
  const anonymous = createSupabaseClient({ url, publishableKey });
  const workspaceId = randomUUID();
  const slug = `browser-${randomUUID()}`;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Prague",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const bookingDate = tomorrow.toISOString().slice(0, 10);
  let userId: string | undefined;
  try {
    console.log("[rb] line 33", new Date().toISOString());
    const createdWorkspace = await admin.from("workspaces").insert({
      id: workspaceId,
      name: "Browser Test Studio",
      slug,
      timezone: "Europe/Prague",
    });
    console.log("[rb] line 39", new Date().toISOString());
    expect(createdWorkspace.error).toBeNull();
    console.log("[rb] line 40", new Date().toISOString());
    expect(
      (
        await admin
          .from("booking_links")
          .insert({ slug, workspace_id: workspaceId })
      ).error,
    ).toBeNull();
    console.log("[rb] line 47", new Date().toISOString());
    const owner = await createAuthenticatedTestUser({
      admin,
      url,
      publishableKey,
      email: `${slug}@example.test`,
      password: `Test-${slug}!`,
    });
    userId = owner.user.id;
    console.log("[rb] line 55", new Date().toISOString());
    expect(
      (
        await admin
          .from("workspace_members")
          .insert({ workspace_id: workspaceId, user_id: userId, role: "owner" })
      ).error,
    ).toBeNull();
    console.log("[rb] line 62", new Date().toISOString());
    const services = await admin
      .from("services")
      .insert(
        ["Manicure", "Pedicure"].map((name) => ({
          name,
          workspace_id: workspaceId,
          duration_minutes: 30,
          price_amount: 250,
        })),
      )
      .select("id");
    console.log("[rb] line 73", new Date().toISOString());
    expect(services.error).toBeNull();
    console.log("[rb] line 74", new Date().toISOString());
    const ids = services.data?.map((service) => service.id);
    if (ids?.length !== 2) throw new Error("Missing test services");
    console.log("[rb] line 76", new Date().toISOString());
    expect(
      (
        await admin.from("availability_rules").insert({
          workspace_id: workspaceId,
          day_of_week: tomorrow.getUTCDay(),
          start_local_time: "08:00",
          end_local_time: "20:00",
          valid_from: bookingDate,
        })
      ).error,
    ).toBeNull();

    console.log("[rb] line 88", new Date().toISOString());
    await page.goto(`/?slug=${slug}`);
    console.log("[rb] line 89", new Date().toISOString());
    await expect(
      page.getByRole("heading", { name: "Browser Test Studio" }),
    ).toBeVisible();
    console.log("[rb] line 92", new Date().toISOString());
    await page
      .locator(".service-option")
      .filter({ hasText: "Pedicure" })
      .click();
    console.log("[rb] line 96", new Date().toISOString());
    await expect(page.locator(".selected-services-summary")).toContainText(
      "1 h",
    );
    console.log("[rb] line 99", new Date().toISOString());
    await page.getByLabel("Choose a date").fill(today);
    console.log("[rb] line 100", new Date().toISOString());
    const slotsResponse = page.waitForResponse((response) => {
      if (
        !response.url().includes("/rpc/get_public_available_slots_for_services")
      )
        return false;
      const body = response.request().postDataJSON() as { p_date?: string };
      return body.p_date === bookingDate;
    });
    console.log("[rb] line 108", new Date().toISOString());
    await page.getByLabel("Choose a date").fill(bookingDate);
    console.log("[rb] line 109", new Date().toISOString());
    expect((await slotsResponse).status()).toBe(200);
    console.log("[rb] line 110", new Date().toISOString());
    const slot = page.locator(".slot-option").first();
    console.log("[rb] line 111", new Date().toISOString());
    await expect(slot).toBeVisible();
    console.log("[rb] line 112", new Date().toISOString());
    await slot.click();
    console.log("[rb] line 113", new Date().toISOString());
    await expect(slot).toHaveAttribute("aria-pressed", "true");
    console.log("[rb] line 114", new Date().toISOString());
    await page.getByLabel("Name").fill("Test customer");
    console.log("[rb] line 115", new Date().toISOString());
    await page
      .getByRole("textbox", { name: /Email/ })
      .fill(`${slug}-customer@example.test`);
    console.log("[rb] line 118", new Date().toISOString());
    const bookingResponse = page.waitForResponse((response) =>
      response.url().includes("/rpc/create_public_booking_with_services"),
    );
    console.log("[rb] line 121", new Date().toISOString());
    await page.getByRole("button", { name: "Confirm booking" }).click();
    console.log("[rb] line 122", new Date().toISOString());
    expect((await bookingResponse).status()).toBe(200);
    console.log("[rb] line 123", new Date().toISOString());
    await expect(
      page.getByText("Booking request sent", { exact: true }),
    ).toBeVisible();

    console.log("[rb] line 127", new Date().toISOString());
    const pending = await owner.client.rpc(
      "list_master_pending_booking_requests",
      { p_workspace_id: workspaceId },
    );
    console.log("[rb] line 131", new Date().toISOString());
    expect(pending.error).toBeNull();
    console.log("[rb] line 132", new Date().toISOString());
    expect(pending.data).toHaveLength(1);
    console.log("[rb] line 133", new Date().toISOString());
    const appointment = pending.data?.[0];
    if (!appointment) throw new Error("Booking not visible to master");
    console.log("[rb] line 135", new Date().toISOString());
    const masterPage = await page.context().newPage();
    console.log("[rb] line 136", new Date().toISOString());
    await masterPage.addInitScript(() =>
      localStorage.setItem("schedule-masters.locale", "en"),
    );
    console.log("[rb] line 139", new Date().toISOString());
    await masterPage.goto("http://127.0.0.1:19057/");
    console.log("[rb] line 140", new Date().toISOString());
    await masterPage
      .getByRole("button", {
        name: "Already have an account? Sign in",
        exact: true,
      })
      .click();
    console.log("[rb] line 146", new Date().toISOString());
    await masterPage
      .getByRole("textbox", { name: "Email", exact: true })
      .fill(`${slug}@example.test`);
    console.log("[rb] line 149", new Date().toISOString());
    await masterPage
      .getByRole("textbox", { name: "Password", exact: true })
      .fill(`Test-${slug}!`);
    console.log("[rb] line 152", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Sign in", exact: true })
      .click();
    console.log("[rb] line 155", new Date().toISOString());
    await masterPage.getByRole("button", { name: /Requests/ }).click();
    console.log("[rb] line 156", new Date().toISOString());
    await expect(masterPage.getByText("Test customer").last()).toBeVisible();
    console.log("[rb] line 157", new Date().toISOString());
    const decisionResponse = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/set_appointment_status"),
    );
    console.log("[rb] line 160", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Confirm", exact: true })
      .click();
    console.log("[rb] line 163", new Date().toISOString());
    expect((await decisionResponse).status()).toBe(200);
    console.log("[rb] line 164", new Date().toISOString());
    await expect(
      masterPage.getByText("There are no new requests yet."),
    ).toBeVisible();
    console.log("[rb] line 167", new Date().toISOString());
    const confirmed = await admin
      .from("appointments")
      .select("status")
      .eq("id", appointment.id)
      .single();
    console.log("[rb] line 172", new Date().toISOString());
    expect(confirmed.error).toBeNull();
    console.log("[rb] line 173", new Date().toISOString());
    expect(confirmed.data?.status).toBe("confirmed");
    console.log("[rb] line 174", new Date().toISOString());
    const occupiedSlots = await anonymous.rpc(
      "get_public_available_slots_for_services",
      { p_slug: slug, p_service_ids: ids, p_date: bookingDate },
    );
    console.log("[rb] line 178", new Date().toISOString());
    expect(occupiedSlots.error).toBeNull();
    console.log("[rb] line 179", new Date().toISOString());
    expect(
      occupiedSlots.data?.some(
        (item) =>
          Date.parse(item.starts_at) === Date.parse(appointment.starts_at),
      ),
    ).toBe(false);
    console.log("[rb] line 185", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Close", exact: true })
      .click();
    console.log("[rb] line 188", new Date().toISOString());
    await masterPage
      .getByRole("tab", { name: "Calendar", exact: true })
      .click();
    console.log("[rb] line 191", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Next date", exact: true })
      .click();
    console.log("[rb] line 194", new Date().toISOString());
    await masterPage.getByRole("button", { name: /Test customer/ }).click();
    console.log("[rb] line 195", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Cancel booking", exact: true })
      .click();
    console.log("[rb] line 198", new Date().toISOString());
    const cancelResponse = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/set_appointment_status"),
    );
    console.log("[rb] line 201", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Cancel booking", exact: true })
      .last()
      .click();
    console.log("[rb] line 205", new Date().toISOString());
    expect((await cancelResponse).status()).toBe(200);
    console.log("[rb] line 206", new Date().toISOString());
    await expect
      .poll(async () => {
        const result = await admin
          .from("appointments")
          .select("status")
          .eq("id", appointment.id)
          .single();
        return result.data?.status;
      })
      .toBe("cancelled_by_master");
    console.log("[rb] line 216", new Date().toISOString());
    const slots = await anonymous.rpc(
      "get_public_available_slots_for_services",
      { p_slug: slug, p_service_ids: ids, p_date: bookingDate },
    );
    console.log("[rb] line 220", new Date().toISOString());
    expect(slots.error).toBeNull();
    console.log("[rb] line 221", new Date().toISOString());
    expect(
      slots.data?.some(
        (item) =>
          Date.parse(item.starts_at) === Date.parse(appointment.starts_at),
      ),
    ).toBe(true);

    console.log("[rb] line 228", new Date().toISOString());
    await expect(
      masterPage.getByText("No clients match this time."),
    ).toBeVisible();
    console.log("[rb] line 231", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Close", exact: true })
      .click();
    console.log("[rb] line 234", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: /08:00, Tap to create a booking/ })
      .click();
    console.log("[rb] line 237", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "New booking", exact: true })
      .last()
      .click();
    // No service is preselected; the master picks both.
    console.log("[rb] line 242", new Date().toISOString());
    await masterPage.getByRole("button", { name: /Add service/ }).click();
    console.log("[rb] line 243", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: /Manicure/ })
      .last()
      .click();
    console.log("[rb] line 247", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: /Pedicure/ })
      .last()
      .click();
    console.log("[rb] line 251", new Date().toISOString());
    await masterPage.getByRole("button", { name: "Done", exact: true }).click();
    console.log("[rb] line 252", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "08:00 AM", exact: true })
      .click();
    console.log("[rb] line 255", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Continue", exact: true })
      .click();
    console.log("[rb] line 258", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "New customer", exact: true })
      .click();
    console.log("[rb] line 261", new Date().toISOString());
    await masterPage
      .getByLabel("Customer name *", { exact: true })
      .fill("Manual customer");
    console.log("[rb] line 264", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Continue", exact: true })
      .click();
    console.log("[rb] line 267", new Date().toISOString());
    const manualResponse = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/create_master_booking_with_services"),
    );
    console.log("[rb] line 270", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Create booking", exact: true })
      .click();
    console.log("[rb] line 273", new Date().toISOString());
    const createdResponse = await manualResponse;
    console.log("[rb] line 274", new Date().toISOString());
    expect(createdResponse.status()).toBe(200);
    console.log("[rb] line 275", new Date().toISOString());
    const manual = (await createdResponse.json()) as {
      id: string;
      startsAt: string;
    };
    console.log("[rb] line 279", new Date().toISOString());
    expect(manual).toMatchObject({
      durationMinutes: 60,
      priceAmount: 500,
      serviceName: "Manicure + Pedicure",
    });
    console.log("[rb] line 284", new Date().toISOString());
    const manualServices = await admin
      .from("appointment_services")
      .select("position, service_name_snapshot")
      .eq("appointment_id", manual.id)
      .order("position");
    console.log("[rb] line 289", new Date().toISOString());
    expect(manualServices.error).toBeNull();
    console.log("[rb] line 290", new Date().toISOString());
    expect(manualServices.data).toEqual([
      { position: 1, service_name_snapshot: "Manicure" },
      { position: 2, service_name_snapshot: "Pedicure" },
    ]);
    console.log("[rb] line 294", new Date().toISOString());
    const afterManualBooking = await anonymous.rpc(
      "get_public_available_slots_for_services",
      { p_slug: slug, p_service_ids: ids, p_date: bookingDate },
    );
    console.log("[rb] line 298", new Date().toISOString());
    expect(afterManualBooking.error).toBeNull();
    console.log("[rb] line 299", new Date().toISOString());
    expect(
      afterManualBooking.data?.some(
        (item) => Date.parse(item.starts_at) === Date.parse(manual.startsAt),
      ),
    ).toBe(false);
    console.log("[rb] line 304", new Date().toISOString());
    await expect(
      masterPage.getByRole("button", { name: /Manual customer/ }),
    ).toBeVisible();
    console.log("[rb] line 307", new Date().toISOString());
    expect(afterManualBooking.data?.length).toBeGreaterThan(0);
    console.log("[rb] line 308", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Configure day", exact: true })
      .click();
    console.log("[rb] line 311", new Date().toISOString());
    await masterPage
      .getByRole("radio", { name: "Day off", exact: true })
      .click();
    console.log("[rb] line 314", new Date().toISOString());
    await expect(masterPage.getByText("Conflicting bookings: 1")).toBeVisible();
    console.log("[rb] line 315", new Date().toISOString());
    const closeDayResponse = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/set_master_availability_date_override"),
    );
    console.log("[rb] line 318", new Date().toISOString());
    await masterPage.getByRole("button", { name: "Save", exact: true }).click();
    console.log("[rb] line 319", new Date().toISOString());
    expect((await closeDayResponse).status()).toBe(200);
    console.log("[rb] line 320", new Date().toISOString());
    const closedSlots = await anonymous.rpc(
      "get_public_available_slots_for_services",
      {
        p_slug: slug,
        p_service_ids: ids,
        p_date: bookingDate,
      },
    );
    console.log("[rb] line 328", new Date().toISOString());
    expect(closedSlots.error).toBeNull();
    console.log("[rb] line 329", new Date().toISOString());
    expect(closedSlots.data).toEqual([]);
    console.log("[rb] line 330", new Date().toISOString());
    const preserved = await admin
      .from("appointments")
      .select("status")
      .eq("id", manual.id)
      .single();
    console.log("[rb] line 335", new Date().toISOString());
    expect(preserved.error).toBeNull();
    console.log("[rb] line 336", new Date().toISOString());
    expect(preserved.data?.status).toBe("confirmed");
    console.log("[rb] line 337", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Configure day", exact: true })
      .click();
    console.log("[rb] line 340", new Date().toISOString());
    const restoreResponse = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/clear_master_availability_date_override"),
    );
    console.log("[rb] line 343", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Restore weekly schedule", exact: true })
      .click();
    console.log("[rb] line 346", new Date().toISOString());
    expect((await restoreResponse).status()).toBe(200);
    console.log("[rb] line 347", new Date().toISOString());
    const reopenedSlots = await anonymous.rpc(
      "get_public_available_slots_for_services",
      {
        p_slug: slug,
        p_service_ids: ids,
        p_date: bookingDate,
      },
    );
    console.log("[rb] line 355", new Date().toISOString());
    expect(reopenedSlots.error).toBeNull();
    console.log("[rb] line 356", new Date().toISOString());
    expect(reopenedSlots.data?.length).toBeGreaterThan(0);
    console.log("[rb] line 357", new Date().toISOString());
    expect(
      reopenedSlots.data?.some(
        (item) => Date.parse(item.starts_at) === Date.parse(manual.startsAt),
      ),
    ).toBe(false);
    console.log("[rb] line 362", new Date().toISOString());
    const localTime = (date: string) =>
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Prague",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(date));
    console.log("[rb] line 369", new Date().toISOString());
    expect(
      reopenedSlots.data?.some((item) => localTime(item.starts_at) === "12:00"),
    ).toBe(true);
    console.log("[rb] line 372", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Configure day", exact: true })
      .click();
    console.log("[rb] line 375", new Date().toISOString());
    await masterPage
      .getByRole("dialog")
      .getByRole("button", { name: "Add break", exact: true })
      .click();
    console.log("[rb] line 379", new Date().toISOString());
    await masterPage
      .getByLabel("Name or reason", { exact: true })
      .fill("Lunch test");
    console.log("[rb] line 382", new Date().toISOString());
    const createBlock = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/create_master_availability_block"),
    );
    console.log("[rb] line 385", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Block time", exact: true })
      .click();
    console.log("[rb] line 388", new Date().toISOString());
    expect((await createBlock).status()).toBe(200);
    console.log("[rb] line 389", new Date().toISOString());
    const blockSlots = await anonymous.rpc(
      "get_public_available_slots_for_services",
      { p_slug: slug, p_service_ids: ids, p_date: bookingDate },
    );
    console.log("[rb] line 393", new Date().toISOString());
    expect(blockSlots.error).toBeNull();
    console.log("[rb] line 394", new Date().toISOString());
    expect(
      blockSlots.data?.some((item) => localTime(item.starts_at) === "12:00"),
    ).toBe(false);
    console.log("[rb] line 397", new Date().toISOString());
    expect(
      blockSlots.data?.some((item) => localTime(item.starts_at) === "14:00"),
    ).toBe(true);
    console.log("[rb] line 400", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Lunch test, Edit break", exact: true })
      .click();
    console.log("[rb] line 403", new Date().toISOString());
    const editBreak = masterPage.getByRole("dialog");
    console.log("[rb] line 404", new Date().toISOString());
    await editBreak.getByLabel("End", { exact: true }).fill("15:00");
    console.log("[rb] line 405", new Date().toISOString());
    await editBreak.getByLabel("Start", { exact: true }).fill("14:00");
    console.log("[rb] line 406", new Date().toISOString());
    const updateBlock = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/update_master_availability_block"),
    );
    console.log("[rb] line 409", new Date().toISOString());
    await editBreak
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    console.log("[rb] line 412", new Date().toISOString());
    expect((await updateBlock).status()).toBe(200);
    console.log("[rb] line 413", new Date().toISOString());
    const movedSlots = await anonymous.rpc(
      "get_public_available_slots_for_services",
      { p_slug: slug, p_service_ids: ids, p_date: bookingDate },
    );
    console.log("[rb] line 417", new Date().toISOString());
    expect(movedSlots.error).toBeNull();
    console.log("[rb] line 418", new Date().toISOString());
    const movedTimes = movedSlots.data?.map((item) =>
      localTime(item.starts_at),
    );
    console.log("[rb] line 421", new Date().toISOString());
    expect(movedTimes).toContain("12:00");
    console.log("[rb] line 422", new Date().toISOString());
    expect(movedTimes).not.toContain("14:00");
    // Pauses are managed from the calendar itself (no separate list).
    console.log("[rb] line 424", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Lunch test, Edit break", exact: true })
      .click();
    console.log("[rb] line 427", new Date().toISOString());
    const deleteDialog = masterPage.getByRole("dialog");
    console.log("[rb] line 428", new Date().toISOString());
    await deleteDialog
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    console.log("[rb] line 431", new Date().toISOString());
    const deleteBlock = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/delete_master_availability_block"),
    );
    console.log("[rb] line 434", new Date().toISOString());
    await deleteDialog
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    console.log("[rb] line 437", new Date().toISOString());
    expect((await deleteBlock).status()).toBe(200);
    console.log("[rb] line 438", new Date().toISOString());
    const restoredBlockSlots = await anonymous.rpc(
      "get_public_available_slots_for_services",
      { p_slug: slug, p_service_ids: ids, p_date: bookingDate },
    );
    console.log("[rb] line 442", new Date().toISOString());
    expect(restoredBlockSlots.error).toBeNull();
    console.log("[rb] line 443", new Date().toISOString());
    expect(
      restoredBlockSlots.data?.some(
        (item) => localTime(item.starts_at) === "14:00",
      ),
    ).toBe(true);
    console.log("[rb] line 448", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: /10:00, Tap to create a booking/ })
      .click();
    console.log("[rb] line 451", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "New booking", exact: true })
      .last()
      .click();
    console.log("[rb] line 455", new Date().toISOString());
    await masterPage.getByRole("button", { name: /Add service/ }).click();
    console.log("[rb] line 456", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: /Manicure/ })
      .last()
      .click();
    console.log("[rb] line 460", new Date().toISOString());
    await masterPage.getByRole("button", { name: "Done", exact: true }).click();
    console.log("[rb] line 461", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "10:00 AM", exact: true })
      .click();
    console.log("[rb] line 464", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Continue", exact: true })
      .click();
    console.log("[rb] line 467", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "New customer", exact: true })
      .click();
    console.log("[rb] line 470", new Date().toISOString());
    await masterPage
      .getByLabel("Customer name *", { exact: true })
      .fill("Series customer");
    console.log("[rb] line 473", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Continue", exact: true })
      .click();
    console.log("[rb] line 476", new Date().toISOString());
    await masterPage
      .getByRole("checkbox", { name: "Repeat appointment" })
      .click();
    console.log("[rb] line 479", new Date().toISOString());
    await masterPage
      .getByLabel("Total visits (2–24)", { exact: true })
      .fill("2");
    console.log("[rb] line 482", new Date().toISOString());
    const seriesResponse = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/create_master_recurring_bookings"),
    );
    console.log("[rb] line 485", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Create booking", exact: true })
      .click();
    console.log("[rb] line 488", new Date().toISOString());
    const createdSeries = await seriesResponse;
    console.log("[rb] line 489", new Date().toISOString());
    expect(createdSeries.status()).toBe(200);
    console.log("[rb] line 490", new Date().toISOString());
    const series = (await createdSeries.json()) as {
      appointments: { id: string }[];
    };
    console.log("[rb] line 493", new Date().toISOString());
    expect(series.appointments).toHaveLength(2);
    console.log("[rb] line 494", new Date().toISOString());
    const seriesVisits = await admin
      .from("appointments")
      .select("appointment_series_id, starts_at, status")
      .in(
        "id",
        series.appointments.map(({ id }) => id),
      )
      .order("starts_at");
    console.log("[rb] line 502", new Date().toISOString());
    expect(seriesVisits.error).toBeNull();
    console.log("[rb] line 503", new Date().toISOString());
    expect(seriesVisits.data).toHaveLength(2);
    console.log("[rb] line 504", new Date().toISOString());
    expect(seriesVisits.data?.[0]?.appointment_series_id).toBeTruthy();
    console.log("[rb] line 505", new Date().toISOString());
    expect(seriesVisits.data?.[1]?.appointment_series_id).toBe(
      seriesVisits.data?.[0]?.appointment_series_id,
    );
    console.log("[rb] line 508", new Date().toISOString());
    expect(seriesVisits.data?.map(({ status }) => status)).toEqual([
      "confirmed",
      "confirmed",
    ]);
    console.log("[rb] line 512", new Date().toISOString());
    expect(
      seriesVisits.data?.map(({ starts_at }) => localTime(starts_at)),
    ).toEqual(["10:00", "10:00"]);
    console.log("[rb] line 515", new Date().toISOString());
    await expect(
      masterPage.getByRole("button", { name: /Series customer/ }),
    ).toBeVisible();
    console.log("[rb] line 518", new Date().toISOString());
    const followingWeek = new Date(tomorrow);
    followingWeek.setUTCDate(followingWeek.getUTCDate() + 7);
    console.log("[rb] line 520", new Date().toISOString());
    const secondDate = followingWeek.toISOString().slice(0, 10);
    console.log("[rb] line 521", new Date().toISOString());
    const seriesDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Prague",
    });
    console.log("[rb] line 524", new Date().toISOString());
    expect(
      seriesVisits.data?.map(({ starts_at }) =>
        seriesDate.format(new Date(starts_at)),
      ),
    ).toEqual([bookingDate, secondDate]);
    console.log("[rb] line 529", new Date().toISOString());
    const controlDay = new Date(tomorrow);
    controlDay.setUTCDate(controlDay.getUTCDate() + 14);
    console.log("[rb] line 531", new Date().toISOString());
    const controlDate = controlDay.toISOString().slice(0, 10);
    async function slotsForDate(date: string) {
      const result = await anonymous.rpc(
        "get_public_available_slots_for_services",
        {
          p_slug: slug,
          p_service_ids: ids,
          p_date: date,
        },
      );
      expect(result.error).toBeNull();
      return result.data;
    }
    for (const date of [bookingDate, secondDate]) {
      expect(
        (await slotsForDate(date))?.map(({ starts_at }) =>
          localTime(starts_at),
        ),
      ).not.toContain("10:00");
    }
    console.log("[rb] line 551", new Date().toISOString());
    await masterPage.getByRole("button", { name: /Series customer/ }).click();
    console.log("[rb] line 552", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Cancel future appointments in series" })
      .click();
    console.log("[rb] line 555", new Date().toISOString());
    await expect(
      masterPage.getByText("Appointments to be cancelled:"),
    ).toBeVisible();
    console.log("[rb] line 558", new Date().toISOString());
    const cancelSeriesResponse = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/cancel_master_appointment_series_future"),
    );
    console.log("[rb] line 561", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Cancel future appointments", exact: true })
      .click();
    console.log("[rb] line 564", new Date().toISOString());
    const cancelledSeries = await cancelSeriesResponse;
    console.log("[rb] line 565", new Date().toISOString());
    expect(cancelledSeries.status()).toBe(200);
    console.log("[rb] line 566", new Date().toISOString());
    expect(await cancelledSeries.json()).toMatchObject({ cancelledCount: 2 });
    console.log("[rb] line 567", new Date().toISOString());
    const cancelledVisits = await admin
      .from("appointments")
      .select("status")
      .in(
        "id",
        series.appointments.map(({ id }) => id),
      );
    console.log("[rb] line 574", new Date().toISOString());
    expect(cancelledVisits.error).toBeNull();
    console.log("[rb] line 575", new Date().toISOString());
    expect(cancelledVisits.data?.map(({ status }) => status)).toEqual([
      "cancelled_by_master",
      "cancelled_by_master",
    ]);
    for (const date of [bookingDate, secondDate]) {
      expect(
        (await slotsForDate(date))?.map(({ starts_at }) =>
          localTime(starts_at),
        ),
      ).toContain("10:00");
    }
    console.log("[rb] line 586", new Date().toISOString());
    const controlSlots = await slotsForDate(controlDate);
    console.log("[rb] line 587", new Date().toISOString());
    expect(controlSlots?.length).toBeGreaterThan(0);
    console.log("[rb] line 588", new Date().toISOString());
    await masterPage.getByRole("tab", { name: "Month", exact: true }).click();
    console.log("[rb] line 589", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Configure several days", exact: true })
      .click();
    for (const date of [bookingDate, secondDate]) {
      await masterPage
        .getByTestId(`calendar-month-day-${date}`)
        .first()
        .click();
    }
    console.log("[rb] line 598", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Close working days: 2", exact: true })
      .click();
    console.log("[rb] line 601", new Date().toISOString());
    const bulkResponse = masterPage.waitForResponse((response) =>
      response.url().includes("/rpc/set_master_availability_date_overrides"),
    );
    console.log("[rb] line 604", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Apply changes", exact: true })
      .click();
    console.log("[rb] line 607", new Date().toISOString());
    expect((await bulkResponse).status()).toBe(200);
    console.log("[rb] line 608", new Date().toISOString());
    expect(await slotsForDate(bookingDate)).toEqual([]);
    console.log("[rb] line 609", new Date().toISOString());
    expect(await slotsForDate(secondDate)).toEqual([]);
    console.log("[rb] line 610", new Date().toISOString());
    expect(await slotsForDate(controlDate)).toEqual(controlSlots);
    console.log("[rb] line 611", new Date().toISOString());
    await masterPage
      .getByRole("dialog")
      .getByRole("button", { name: "Close", exact: true })
      .click();
    console.log("[rb] line 615", new Date().toISOString());
    await masterPage
      .getByRole("tab", { name: "Customers", exact: true })
      .click();
    console.log("[rb] line 618", new Date().toISOString());
    await masterPage
      .getByRole("textbox", { name: "Name, phone, or email" })
      .fill("Manual customer");
    console.log("[rb] line 621", new Date().toISOString());
    await masterPage
      // Customer rows announce name, contact and visit count.
      .getByRole("button", { name: /^Manual customer,/ })
      .click();
    console.log("[rb] line 625", new Date().toISOString());
    await expect(
      masterPage.getByText("Booking history", { exact: true }),
    ).toBeVisible();
    console.log("[rb] line 628", new Date().toISOString());
    const visit = masterPage.getByRole("button", {
      name: /Manicure \+ Pedicure/,
    });
    console.log("[rb] line 631", new Date().toISOString());
    await expect(visit).toBeVisible();
    console.log("[rb] line 632", new Date().toISOString());
    await expect(visit.getByText("Confirmed", { exact: true })).toBeVisible();
    console.log("[rb] line 633", new Date().toISOString());
    await visit.click();
    console.log("[rb] line 634", new Date().toISOString());
    const details = masterPage.getByRole("dialog");
    console.log("[rb] line 635", new Date().toISOString());
    const visitNote = "Use the same polish next time.";
    console.log("[rb] line 636", new Date().toISOString());
    await details
      .getByRole("textbox", { name: "Visit note", exact: true })
      .fill(visitNote);
    console.log("[rb] line 639", new Date().toISOString());
    await details
      .getByRole("button", { name: "Save note", exact: true })
      .click();
    console.log("[rb] line 642", new Date().toISOString());
    await expect(
      details.getByText("Note saved", { exact: true }),
    ).toBeVisible();
    console.log("[rb] line 645", new Date().toISOString());
    await details.getByRole("button", { name: "Cancel", exact: true }).click();
    console.log("[rb] line 646", new Date().toISOString());
    await expect(
      masterPage.getByText(visitNote, { exact: true }),
    ).toBeVisible();
    console.log("[rb] line 649", new Date().toISOString());
    const savedVisit = await admin
      .from("appointments")
      .select("master_note")
      .eq("id", manual.id)
      .single();
    console.log("[rb] line 654", new Date().toISOString());
    expect(savedVisit.error).toBeNull();
    console.log("[rb] line 655", new Date().toISOString());
    expect(savedVisit.data?.master_note).toBe(visitNote);
    console.log("[rb] line 656", new Date().toISOString());
    await masterPage
      .getByRole("tab", { name: "Finances", exact: true })
      .click();
    console.log("[rb] line 659", new Date().toISOString());
    await masterPage
      .getByRole("button", { name: "Date range", exact: true })
      .click();
    console.log("[rb] line 662", new Date().toISOString());
    const dateLabel = new Intl.DateTimeFormat("en-US", {
      dateStyle: "long",
      timeZone: "UTC",
    }).format(tomorrow);
    console.log("[rb] line 666", new Date().toISOString());
    const financeResponse = masterPage.waitForResponse((response) => {
      if (!response.url().includes("/rpc/get_master_finance_report"))
        return false;
      const body = response.request().postDataJSON();
      return body.p_from_date === bookingDate && body.p_to_date === bookingDate;
    });
    for (const field of ["From", "To"]) {
      await masterPage
        .getByRole("button", { name: field, exact: true })
        .click();
      await expect(
        masterPage.getByRole("heading", { name: "Choose a date" }),
      ).toBeVisible();
      const day = masterPage.getByRole("button", {
        name: dateLabel,
        exact: true,
      });
      if (!(await day.isVisible())) {
        await masterPage
          .getByRole("button", { name: "Next month", exact: true })
          .click();
      }
      await day.click();
      await masterPage.getByText("Done", { exact: true }).click();
    }
    console.log("[rb] line 691", new Date().toISOString());
    const finance = await financeResponse;
    console.log("[rb] line 692", new Date().toISOString());
    expect(finance.status()).toBe(200);
    console.log("[rb] line 693", new Date().toISOString());
    expect(await finance.json()).toMatchObject({
      completedCount: 0,
      expectedByCurrency: { CZK: 500 },
    });
    console.log("[rb] line 697", new Date().toISOString());
    const expectedAmount = formatCurrency(500, "en", "CZK");
    console.log("[rb] line 698", new Date().toISOString());
    await expect(
      masterPage.getByText("Expected", { exact: true }),
    ).toBeVisible();
    console.log("[rb] line 701", new Date().toISOString());
    await expect(
      masterPage
        .getByText(expectedAmount, { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    console.log("[rb] line 706", new Date().toISOString());
    await masterPage.close();
    console.log("[rb] line 707", new Date().toISOString());
    await owner.client.auth.signOut();
  } finally {
    console.log("[rb] line 709", new Date().toISOString());
    await admin.from("workspaces").delete().eq("id", workspaceId);
    if (userId) await admin.auth.admin.deleteUser(userId);
    console.log("[rb] line 711", new Date().toISOString());
    await anonymous.removeAllChannels();
  }
});
