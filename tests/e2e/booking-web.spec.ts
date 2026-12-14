import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";

const slotButtonName = /\d{1,2}:\d{2} (AM|PM)/;

async function openTimeStep(page: Page) {
  await page.getByRole("button", { name: "Choose a time" }).click();
  await expect(
    page.getByRole("heading", { name: "Choose a date and time" }),
  ).toBeVisible();
}

async function pickFirstSlotAndContinue(page: Page) {
  await page.getByRole("button", { name: slotButtonName }).first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Your details" }),
  ).toBeVisible();
}

test.describe("public booking web", () => {
  test("loads a private appointment link and confirms without exposing customer contact data", async ({
    page,
  }) => {
    const actions: Record<string, unknown>[] = [];
    await page.route("**/rest/v1/rpc/get_customer_appointment", (route) =>
      route.fulfill({
        json: {
          appointmentId: "appointment-1",
          canCancel: true,
          canConfirm: true,
          endsAt: "2030-01-03T10:00:00.000Z",
          serviceName: "Manicure",
          startsAt: "2030-01-03T09:00:00.000Z",
          status: "pending",
          timezone: "Europe/Prague",
          workspaceName: "Elena Beauty",
        },
      }),
    );
    await page.route(
      "**/rest/v1/rpc/update_customer_appointment",
      async (route) => {
        actions.push(route.request().postDataJSON() as Record<string, unknown>);
        await route.fulfill({
          json: { id: "appointment-1", status: "confirmed" },
        });
      },
    );

    await page.goto(`/#token=${"a".repeat(128)}`);

    await expect(
      page.getByRole("heading", { name: "Elena Beauty" }),
    ).toBeVisible();
    await expect(page.getByText("Private Customer")).not.toBeVisible();
    await expect(page.getByText("private@example.test")).not.toBeVisible();
    await page.getByRole("button", { name: "Confirm booking" }).click();

    await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
    expect(actions).toEqual([
      { p_action: "confirm", p_token: "a".repeat(128) },
    ]);
    await expect(page).toHaveURL(/\/$/);
  });

  test("asks for confirmation before cancelling a customer appointment", async ({
    page,
  }) => {
    const actions: Record<string, unknown>[] = [];
    await page.route("**/rest/v1/rpc/get_customer_appointment", (route) =>
      route.fulfill({
        json: {
          appointmentId: "appointment-2",
          canCancel: true,
          canConfirm: false,
          endsAt: "2030-01-03T10:00:00.000Z",
          serviceName: "Manicure",
          startsAt: "2030-01-03T09:00:00.000Z",
          status: "confirmed",
          timezone: "Europe/Prague",
          workspaceName: "Elena Beauty",
        },
      }),
    );
    await page.route(
      "**/rest/v1/rpc/update_customer_appointment",
      async (route) => {
        actions.push(route.request().postDataJSON() as Record<string, unknown>);
        await route.fulfill({
          json: { id: "appointment-2", status: "cancelled_by_customer" },
        });
      },
    );

    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto(`/#token=${"b".repeat(128)}`);
    const cancelButton = page.getByRole("button", { name: "Cancel booking" });
    await cancelButton.click();
    await expect(
      page.getByText(
        "Are you sure you want to cancel this booking? This cannot be undone.",
        { exact: true },
      ),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth + 1,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "Keep booking" }).click();
    expect(actions).toHaveLength(0);

    await expect(cancelButton).toHaveCSS("border-color", "rgb(180, 35, 24)");
    expect((await cancelButton.boundingBox())?.height).toBeGreaterThanOrEqual(
      44,
    );

    await cancelButton.click();
    await expect(
      page.getByText(
        "Are you sure you want to cancel this booking? This cannot be undone.",
      ),
    ).toBeVisible();
    const confirmCancellation = page.getByRole("button", {
      name: "Confirm cancellation",
    });
    await expect(confirmCancellation).toHaveCSS(
      "background-color",
      "rgb(180, 35, 24)",
    );
    await confirmCancellation.click();

    await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
    expect(actions).toEqual([{ p_action: "cancel", p_token: "b".repeat(128) }]);
  });

  test("does not present the demo workspace on a public booking URL", async ({
    page,
  }) => {
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");

      await expect(
        page.getByRole("heading", { name: "Demo Studio" }),
      ).not.toBeVisible();
      await expect(page.locator("p.error-state")).toBeVisible();
      const retryButton = page.getByRole("button", { name: "Try again" });
      const retryButtonBox = await retryButton.boundingBox();
      expect(retryButtonBox?.height).toBeLessThan(48);
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth + 1,
        ),
      ).toBe(true);
      await page.screenshot({
        path: `test-results/sch81-unavailable-${width}.png`,
      });
    }
  });

  test("shows an unavailable state when the booking workspace cannot be loaded", async ({
    page,
  }) => {
    await page.route("**/rest/v1/rpc/get_public_booking_context", (route) =>
      route.fulfill({ json: null }),
    );
    await page.goto("/?slug=unknown-workspace");

    await expect(page.locator("p.error-state")).toContainText(
      "We couldn't load this booking page.",
    );
    await expect(
      page.getByRole("heading", { name: "Demo Studio" }),
    ).not.toBeVisible();
  });

  test("retries loading the booking workspace", async ({ page }) => {
    let contextRequests = 0;
    await page.route("**/rest/v1/rpc/get_public_available_slots", (route) =>
      route.fulfill({ json: [] }),
    );
    await page.route("**/rest/v1/rpc/get_public_booking_context", (route) => {
      contextRequests += 1;
      return route.fulfill({
        json:
          contextRequests <= 2
            ? null
            : {
                workspace: {
                  id: "workspace-1",
                  name: "Elena Beauty",
                  slug: "elena-beauty",
                  timezone: "Europe/Prague",
                },
                services: [
                  {
                    id: "service-1",
                    name: "Manicure",
                    description: null,
                    durationMinutes: 60,
                    priceAmount: 700,
                    currency: "CZK",
                  },
                ],
              },
      });
    });

    await page.goto("/?slug=elena-beauty");
    await expect(page.locator("p.error-state")).toBeVisible();
    const retryButton = page.getByRole("button", { name: "Try again" });
    await expect(retryButton).toHaveCSS("color", "rgb(32, 37, 34)");
    expect((await retryButton.boundingBox())?.height).toBeGreaterThanOrEqual(
      44,
    );
    await retryButton.click();

    await expect(
      page.getByRole("heading", { name: "Elena Beauty" }),
    ).toBeVisible();
    expect(contextRequests).toBeGreaterThanOrEqual(3);
  });

  test("loads a workspace and creates a booking through its public slug", async ({
    page,
  }) => {
    const bookingRequests: Record<string, unknown>[] = [];
    let createAttempts = 0;
    await page.route("**/rest/v1/rpc/**", async (route) => {
      const url = new URL(route.request().url());
      const body = route.request().postDataJSON() as Record<string, unknown>;

      if (url.pathname.endsWith("/get_public_booking_context")) {
        await route.fulfill({
          json: {
            workspace: {
              id: "workspace-1",
              name: "Elena Beauty",
              slug: "elena-beauty",
              timezone: "Europe/Prague",
            },
            services: [
              {
                id: "service-1",
                name: "Manicure",
                description: null,
                category: "Nails",
                durationMinutes: 60,
                priceAmount: 700,
                currency: "CZK",
              },
              {
                id: "service-2",
                name: "Pedicure",
                description: null,
                category: "Feet",
                durationMinutes: 60,
                priceAmount: 600,
                currency: "CZK",
              },
            ],
          },
        });
        return;
      }

      if (url.pathname.endsWith("/get_public_available_slots_for_services")) {
        expect(body.p_service_ids).toEqual(
          expect.arrayContaining(["service-1"]),
        );
        const isMultiService = (body.p_service_ids as string[]).length === 2;
        expect(body.p_service_ids).toEqual(
          isMultiService ? ["service-1", "service-2"] : ["service-1"],
        );
        await route.fulfill({
          json: [
            {
              starts_at: "2030-01-03T09:00:00.000Z",
              ends_at: isMultiService
                ? "2030-01-03T11:00:00.000Z"
                : "2030-01-03T10:00:00.000Z",
            },
            ...(isMultiService
              ? [
                  {
                    starts_at: "2030-01-03T11:00:00.000Z",
                    ends_at: "2030-01-03T13:00:00.000Z",
                  },
                ]
              : []),
          ],
        });
        return;
      }

      if (url.pathname.endsWith("/create_public_booking_with_services")) {
        bookingRequests.push(body);
        createAttempts += 1;
        if (createAttempts === 1) {
          await route.fulfill({
            status: 400,
            json: {
              code: "P0001",
              message: "Selected time is no longer available",
            },
          });
          return;
        }
        await route.fulfill({
          json: {
            id: "appointment-1",
            startsAt: "2030-01-03T09:00:00.000Z",
            endsAt: "2030-01-03T11:00:00.000Z",
            serviceName: "Manicure + Pedicure",
            serviceItems: [
              {
                serviceName: "Manicure",
                durationMinutes: 60,
                priceAmount: 700,
                currency: "CZK",
              },
              {
                serviceName: "Pedicure",
                durationMinutes: 60,
                priceAmount: 600,
                currency: "CZK",
              },
            ],
            durationMinutes: 120,
            priceAmount: 1300,
            status: "pending",
          },
        });
        return;
      }

      await route.fulfill({ status: 404, json: { message: "Unexpected RPC" } });
    });

    await page.goto("/?slug=elena-beauty");
    await expect(
      page.getByRole("heading", { name: "Elena Beauty" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Choose a time" }),
    ).toBeDisabled();
    const serviceOption = page.locator(".service-option").first();
    await expect(serviceOption).toHaveAttribute("aria-pressed", "false");
    await serviceOption.click();
    await expect(serviceOption).toHaveAttribute("aria-pressed", "true");
    await page
      .getByRole("searchbox", { name: "Search by service or category" })
      .fill("feet");
    const pedicure = page
      .locator(".service-option")
      .filter({ hasText: "Pedicure" });
    await pedicure.click();
    await expect(page.locator(".booking-action-bar")).toContainText(
      "Selected: 2",
    );
    await page.getByRole("button", { name: "Show selected services" }).click();
    await expect(page.locator(".selected-services-summary")).toContainText(
      "2 h",
    );
    await page.getByRole("button", { name: "Remove Pedicure" }).click();
    await expect(page.locator(".booking-action-bar")).toContainText("1 h");
    await pedicure.click();
    await openTimeStep(page);
    await expect(page.locator(".selected-services-recap")).toContainText(
      "Manicure + Pedicure",
    );
    await page.getByLabel("Choose a date").fill("2030-01-03");
    const slotOption = page
      .getByRole("button", {
        name: slotButtonName,
      })
      .first();
    await slotOption.click();
    await expect(slotOption).toHaveAttribute("aria-pressed", "true");
    await expect(slotOption).toHaveCSS("border-width", "2px");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Name").fill("Test client");
    await page.getByLabel("Phone").fill("+420 777 123 456");
    await page
      .getByRole("textbox", { name: /Email/ })
      .fill("test@example.test");
    await page.getByRole("button", { name: "Confirm booking" }).click();
    await expect(page.locator("p.error-state")).toContainText(
      "This time was just taken.",
    );
    await expect(
      page.getByRole("heading", { name: "Choose a date and time" }),
    ).toBeVisible();
    await expect(page.locator(".selected-services-recap")).toContainText(
      "Pedicure",
    );
    await pickFirstSlotAndContinue(page);
    await expect(page.getByLabel("Name")).toHaveValue("Test client");
    await page.getByRole("button", { name: "Confirm booking" }).click();

    await expect(
      page.getByText("Booking request sent", { exact: true }),
    ).toBeVisible();
    expect(bookingRequests).toHaveLength(2);
    expect(bookingRequests[0]).toMatchObject({
      p_slug: "elena-beauty",
      p_service_ids: ["service-1", "service-2"],
      p_name: "Test client",
      p_email: "test@example.test",
      p_phone: "+420 777 123 456",
      p_locale: "en",
    });
    expect(bookingRequests[0]?.p_idempotency_key).toEqual(expect.any(String));
    await expect(page.locator(".confirmation-recap")).toContainText(
      "Manicure, Pedicure",
    );
    await expect(page.locator(".confirmation-panel")).toContainText("2 h");
    await expect(page.locator(".confirmation-panel")).toContainText(
      /CZK\s?1,300(?!\.)/,
    );
  });

  test("completes a booking with the demo fallback", async ({ page }) => {
    await page.goto("/?demo=1");

    await expect(
      page.getByRole("heading", { name: "Demo Studio" }),
    ).toBeVisible();
    await openTimeStep(page);
    await page.getByLabel("Choose a date").fill("2030-01-03");
    await pickFirstSlotAndContinue(page);
    await page.getByLabel("Name").fill("Test client");
    await page.getByLabel("Phone").fill("+420 777 123 456");
    await page
      .getByRole("textbox", { name: /Email/ })
      .fill("test@example.test");
    await page.getByRole("button", { name: "Confirm booking" }).click();

    await expect(
      page.getByText("Booking request sent", { exact: true }),
    ).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "What happens next" }),
    ).toBeVisible();
    await expect(page.locator(".confirmation-next")).toContainText(
      "contact the master",
    );

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Add to calendar" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("chvilio-booking.ics");
    const calendarPath = await download.path();
    const calendarFile = await readFile(calendarPath, "utf8");
    expect(calendarFile).toContain("BEGIN:VEVENT");
    expect(calendarFile).toContain("SUMMARY:");

    const bookAnother = page.getByRole("button", {
      name: "Book another visit",
    });
    await expect(bookAnother).toHaveCSS("color", "rgb(32, 37, 34)");
    expect((await bookAnother.boundingBox())?.height).toBeGreaterThanOrEqual(
      44,
    );
    const confirmationPanel = page.locator(".confirmation-panel");
    const bookAnotherBox = await bookAnother.boundingBox();
    const confirmationPanelContentWidth = await confirmationPanel.evaluate(
      (element) => {
        const styles = window.getComputedStyle(element);
        return (
          element.clientWidth -
          Number.parseFloat(styles.paddingLeft) -
          Number.parseFloat(styles.paddingRight)
        );
      },
    );
    expect(bookAnotherBox?.width).toBeCloseTo(confirmationPanelContentWidth, 0);

    await bookAnother.click();
    await expect(
      page.getByRole("heading", { name: "Demo Studio" }),
    ).toBeVisible();
    expect(new URL(page.url()).searchParams.get("step")).toBeNull();
    await expect(page.locator(".confirmation-panel")).toHaveCount(0);
    await expect(page.locator(".booking-action-bar")).toContainText(
      "Choose a time",
    );
  });

  test("keeps a one-service public booking working with the multi-service RPC", async ({
    page,
  }) => {
    const createdBookings: Record<string, unknown>[] = [];
    await page.route("**/rest/v1/rpc/**", async (route) => {
      const url = new URL(route.request().url());
      const body = route.request().postDataJSON() as Record<string, unknown>;
      if (url.pathname.endsWith("/get_public_booking_context")) {
        await route.fulfill({
          json: {
            workspace: {
              id: "workspace-single",
              name: "Single Service Studio",
              slug: "single-service",
              timezone: "Europe/Prague",
            },
            services: [
              {
                id: "service-single",
                name: "Manicure",
                description: null,
                category: "Nails",
                durationMinutes: 60,
                priceAmount: 700,
                currency: "CZK",
              },
            ],
          },
        });
      } else if (
        url.pathname.endsWith("/get_public_available_slots_for_services")
      ) {
        expect(body.p_service_ids).toEqual(["service-single"]);
        await route.fulfill({
          json: [
            {
              starts_at: "2030-01-03T09:00:00.000Z",
              ends_at: "2030-01-03T10:00:00.000Z",
            },
          ],
        });
      } else if (
        url.pathname.endsWith("/create_public_booking_with_services")
      ) {
        createdBookings.push(body);
        await route.fulfill({
          json: {
            id: "single-appointment",
            startsAt: "2030-01-03T09:00:00.000Z",
            endsAt: "2030-01-03T10:00:00.000Z",
            serviceName: "Manicure",
            serviceItems: [
              {
                serviceName: "Manicure",
                durationMinutes: 60,
                priceAmount: 700,
                currency: "CZK",
              },
            ],
            durationMinutes: 60,
            priceAmount: 700,
            status: "pending",
          },
        });
      } else {
        await route.fulfill({
          status: 404,
          json: { message: "Unexpected RPC" },
        });
      }
    });

    await page.goto("/?slug=single-service");
    await openTimeStep(page);
    await page.getByLabel("Choose a date").fill("2030-01-03");
    await pickFirstSlotAndContinue(page);
    await page.getByLabel("Name").fill("Single customer");
    await page.getByLabel("Phone").fill("777123456");
    await page.getByRole("textbox", { name: /Email/ }).fill("one@example.test");
    await page.getByRole("button", { name: "Confirm booking" }).click();

    await expect(page.locator(".confirmation-recap")).toContainText("Manicure");
    expect(createdBookings).toHaveLength(1);
    expect(createdBookings[0]?.p_service_ids).toEqual(["service-single"]);
  });

  test("explains when a workspace has no available services", async ({
    page,
  }) => {
    await page.route("**/rest/v1/rpc/get_public_booking_context", (route) =>
      route.fulfill({
        json: {
          workspace: {
            id: "workspace-empty",
            name: "New Studio",
            slug: "new-studio",
            timezone: "Europe/Prague",
          },
          services: [],
        },
      }),
    );

    await page.goto("/?slug=new-studio");
    await expect(page.getByRole("status")).toContainText(
      "There are no services available for booking yet.",
    );
    await expect(
      page.getByRole("button", { name: "Choose a time" }),
    ).toHaveCount(0);
  });

  test("links from the booking page footer to the draft privacy policy", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await page.getByRole("radio", { name: "EN" }).click();
    await page.getByRole("link", { name: "Privacy policy" }).click();

    await expect(page).toHaveURL(/\/privacy$/);
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Zásady ochrany osobních údajů",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Privacy policy" }),
    ).toBeVisible();
    await expect(
      page.getByText("Draft – not yet reviewed by a lawyer."),
    ).toBeVisible();
    await expect(
      page.getByText("Koncept – dosud nezkontrolováno právníkem."),
    ).toBeVisible();
    await expect(
      page.getByText("ÚOOÚ", { exact: false }).first(),
    ).toBeVisible();
  });

  test("switches the booking page locale", async ({ page }) => {
    await page.goto("/?demo=1");
    await page.getByRole("radio", { name: "CZ" }).click();
    const czechRadio = page.getByRole("radio", { name: "CZ" });
    await expect(czechRadio).toHaveAttribute("aria-checked", "true");
    await expect(czechRadio).toHaveCSS(
      "background-color",
      "rgb(232, 242, 237)",
    );
    await expect(czechRadio).toHaveCSS("color", "rgb(42, 116, 84)");

    await expect(
      page.getByRole("heading", { name: "Vyberte službu" }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "cs");
  });

  test("keeps booking controls accessible in RU, CZ and EN on narrow screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/?demo=1");

    for (const [label, htmlLocale, actionName] of [
      ["RU", "ru", "Выбрать время"],
      ["CZ", "cs", "Vybrat termín"],
      ["EN", "en", "Choose a time"],
    ]) {
      const localeButton = page.getByRole("radio", { name: label });
      await localeButton.click();
      await expect(localeButton).toHaveAttribute("aria-checked", "true");
      await expect(page.locator("html")).toHaveAttribute("lang", htmlLocale);

      const localeButtonBox = await localeButton.boundingBox();
      expect(localeButtonBox?.height).toBeGreaterThanOrEqual(44);

      const primaryAction = page.getByRole("button", { name: actionName });
      const primaryActionBox = await primaryAction.boundingBox();
      expect(primaryActionBox?.height).toBeGreaterThanOrEqual(48);
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth + 1,
        ),
      ).toBe(true);
    }

    await expect(page.getByRole("radio")).toHaveText([
      "EN",
      "CZ",
      "SK",
      "RU",
      "UA",
    ]);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("radio", { name: "RU" })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("searchbox", { name: "Search by service or category" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.locator(".service-option").first()).toHaveCSS(
      "outline-style",
      "solid",
    );
  });

  test("shows a validation error when required details are missing", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await openTimeStep(page);
    await page.getByLabel("Choose a date").fill("2030-01-03");
    await pickFirstSlotAndContinue(page);
    await page.getByRole("button", { name: "Confirm booking" }).click();

    await expect(page.locator("#booking-name-error")).toHaveText(
      "Enter your name.",
    );
    await expect(page.locator("#booking-phone-error")).toHaveText(
      "Enter your phone so the master can reach you.",
    );
    await expect(page.getByLabel("Name")).toBeFocused();
    await expect(page.getByLabel("Name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await page.getByLabel("Name").fill("Test client");
    await expect(page.locator("#booking-name-error")).toHaveCount(0);
  });

  test("clearly changes the selected date when no times are available", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await openTimeStep(page);
    await page.getByLabel("Choose a date").fill("2030-01-05");

    await expect(
      page.getByText("There are no available times on Saturday, January 5."),
    ).toBeVisible();
    const nextDateButton = page.getByRole("button", {
      name: "Check the next working day",
    });
    await expect(nextDateButton).toHaveCSS("color", "rgb(32, 37, 34)");
    await nextDateButton.click();
    await expect(page.getByLabel("Choose a date")).toHaveValue("2030-01-07");
    await expect(
      page.getByText("Available times for Monday, January 7"),
    ).toBeVisible();
  });

  test("requires a phone, keeps email optional and does not promise an email", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await openTimeStep(page);
    await page.getByLabel("Choose a date").fill("2030-01-03");
    await pickFirstSlotAndContinue(page);

    await expect(page.getByLabel("Phone")).toHaveAttribute("required");
    await expect(page.getByLabel("Phone")).toHaveAttribute(
      "autocomplete",
      "tel",
    );
    await expect(
      page.getByRole("textbox", { name: /Email/ }),
    ).not.toHaveAttribute("required");
    await expect(page.locator(".booking-instruction")).toHaveText(
      "The master will confirm the booking and call you if needed.",
    );
    await page.getByLabel("Name").fill("Test client");
    await page.getByLabel("Phone").fill("12");
    await page.getByRole("button", { name: "Confirm booking" }).click();
    await expect(page.locator("#booking-phone-error")).toHaveText(
      "Enter a valid phone number.",
    );
    await expect(page.locator("#booking-email-error")).toHaveCount(0);
    await expect(page.getByLabel("Phone")).toBeFocused();
    await page.getByRole("textbox", { name: /Email/ }).fill("not-an-email");
    await page.getByLabel("Phone").fill("+420 777 123 456");
    await page.getByRole("button", { name: "Confirm booking" }).click();
    await expect(page.locator("#booking-email-error")).toHaveText(
      "Enter a valid email address.",
    );
    await page.getByRole("textbox", { name: /Email/ }).fill("");
    await page.getByRole("button", { name: "Confirm booking" }).click();
    await expect(
      page.getByText("Booking request sent", { exact: true }),
    ).toBeVisible();
  });

  test("marks full days and offers the nearest free time", async ({ page }) => {
    const localDate = (offset: number) => {
      const date = new Date();
      date.setDate(date.getDate() + offset);
      return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");
    };
    const freeDay = localDate(3);
    const firstStart = new Date(`${freeDay}T10:30:00`).toISOString();
    await page.route("**/rest/v1/rpc/**", async (route) => {
      const url = new URL(route.request().url());
      const body = route.request().postDataJSON() as Record<string, unknown>;
      if (url.pathname.endsWith("/get_public_booking_context")) {
        await route.fulfill({
          json: {
            workspace: {
              id: "workspace-days",
              name: "Days Studio",
              slug: "days-studio",
              timezone: "Europe/Prague",
            },
            services: [
              {
                id: "service-days",
                name: "Manicure",
                description: null,
                category: null,
                durationMinutes: 60,
                priceAmount: 700,
                currency: "CZK",
              },
            ],
          },
        });
        return;
      }
      if (url.pathname.endsWith("/get_public_available_days")) {
        expect(body.p_service_ids).toEqual(["service-days"]);
        await route.fulfill({
          json: Array.from({ length: 21 }, (_, offset) => {
            const day = localDate(offset);
            return {
              day,
              slot_count: day === freeDay ? 2 : 0,
              first_starts_at: day === freeDay ? firstStart : null,
            };
          }),
        });
        return;
      }
      if (url.pathname.endsWith("/get_public_available_slots_for_services")) {
        await route.fulfill({
          json:
            body.p_date === freeDay
              ? [
                  {
                    starts_at: firstStart,
                    ends_at: new Date(
                      new Date(firstStart).getTime() + 3_600_000,
                    ).toISOString(),
                  },
                  {
                    starts_at: new Date(`${freeDay}T14:00:00`).toISOString(),
                    ends_at: new Date(`${freeDay}T15:00:00`).toISOString(),
                  },
                ]
              : [],
        });
        return;
      }
      await route.fulfill({ status: 404, json: { message: "Unexpected RPC" } });
    });

    await page.goto("/?slug=days-studio");
    await openTimeStep(page);
    // The first day with free time opens by itself.
    await expect(page.getByLabel("Choose a date")).toHaveValue(freeDay);
    await expect(page.locator(".date-chip.full").first()).toBeVisible();
    await expect(
      page.locator(`.date-chip[data-date="${freeDay}"]`),
    ).toHaveClass(/free/);
    await expect(page.locator(".slot-group")).toHaveCount(2);

    await page.getByRole("button", { name: /Nearest free time/ }).click();
    await expect(
      page.getByRole("button", { name: slotButtonName }).first(),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("button", { name: /Nearest free time/ }),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Continue" })).toBeEnabled();

    await page.locator(".date-chip").first().click();
    await expect(
      page.getByRole("button", { name: "Next day with free time" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Next day with free time" }).click();
    await expect(page.getByLabel("Choose a date")).toHaveValue(freeDay);
  });

  test("finds services without diacritics", async ({ page }) => {
    await page.route("**/rest/v1/rpc/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith("/get_public_booking_context")) {
        await route.fulfill({
          json: {
            workspace: {
              id: "workspace-cz",
              name: "Studio Praha",
              slug: "studio-praha",
              timezone: "Europe/Prague",
            },
            services: [
              {
                id: "service-manikura",
                name: "Klasická manikúra",
                description: "Péče o kůžičku",
                category: "Ruce",
                durationMinutes: 45,
                priceAmount: 450,
                currency: "CZK",
              },
              {
                id: "service-rasy",
                name: "Prodloužení řas",
                description: null,
                category: "Řasy",
                durationMinutes: 90,
                priceAmount: 1200,
                currency: "CZK",
              },
            ],
          },
        });
        return;
      }
      await route.fulfill({ json: [] });
    });

    await page.goto("/?slug=studio-praha");
    const search = page.getByRole("searchbox", {
      name: "Search by service or category",
    });
    await search.fill("manikura");
    await expect(page.locator(".service-option")).toHaveText([
      /Klasická manikúra/,
    ]);
    await search.fill("RASY");
    await expect(page.locator(".service-option")).toHaveText([
      /Prodloužení řas/,
    ]);
    await search.fill("kuzicku");
    await expect(page.locator(".service-option")).toHaveCount(1);
    await expect(page.locator(".service-option").first()).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  test("browses a large catalogue by category and steps back with the browser", async ({
    page,
  }) => {
    const categories = ["Nails", "Feet", "Lashes"];
    const services = Array.from({ length: 12 }, (_, index) => ({
      id: `service-${index}`,
      name: `Service ${index}`,
      description: null,
      category: categories[index % 3],
      durationMinutes: 30,
      priceAmount: 300 + index,
      currency: "CZK",
    }));
    await page.route("**/rest/v1/rpc/**", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith("/get_public_booking_context")) {
        await route.fulfill({
          json: {
            workspace: {
              id: "workspace-large",
              name: "Large Studio",
              slug: "large-studio",
              timezone: "Europe/Prague",
            },
            services,
          },
        });
        return;
      }
      await route.fulfill({ json: [] });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?slug=large-studio");
    await expect(page.locator(".service-card")).toHaveCount(6);
    await expect(page.locator(".category-row")).toHaveCount(3);
    await page.locator(".category-row").filter({ hasText: "Lashes" }).click();
    await expect(
      page.getByRole("button", { name: "Lashes 4", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".service-option")).toHaveCount(4);
    await page.locator(".service-option").first().click();
    await expect(page.locator(".booking-action-bar")).toContainText(
      "Selected: 1",
    );
    const actionBox = await page
      .getByRole("button", { name: "Choose a time" })
      .boundingBox();
    expect((actionBox?.y ?? 0) + (actionBox?.height ?? 0)).toBeLessThanOrEqual(
      844,
    );

    await openTimeStep(page);
    await expect(page).toHaveURL(/step=time/);
    await page.goBack();
    await expect(
      page.getByRole("heading", { name: "Choose a service" }),
    ).toBeVisible();
    await expect(page.locator(".booking-action-bar")).toContainText(
      "Selected: 1",
    );
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth + 1,
      ),
    ).toBe(true);
  });
});

test.describe("public booking web in another time zone", () => {
  test.use({ timezoneId: "Asia/Tokyo" });

  test("shows times in the master's time zone and says so", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await openTimeStep(page);
    await page.getByLabel("Choose a date").fill("2030-01-03");

    await expect(page.locator(".time-zone-notice")).toContainText(
      "Times are shown in the master's time zone: Central European",
    );
    // Demo slots start at 07:30 UTC: 8:30 in Prague, 16:30 in Tokyo.
    await expect(
      page.getByRole("button", { name: "8:30 AM", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "4:30 PM", exact: true }),
    ).toHaveCount(0);
  });
});
