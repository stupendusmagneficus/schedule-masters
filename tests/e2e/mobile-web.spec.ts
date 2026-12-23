import { expect, test } from "@playwright/test";

// The demo calendar opens on today's month, so month and date labels are computed, not hard-coded.
const monthStart = (offset: number) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + offset, 1, 12);
};
const czechMonth = (date: Date) =>
  new Intl.DateTimeFormat("cs-CZ", { month: "long", year: "numeric" }).format(
    date,
  );
const czechDate = (date: Date) =>
  new Intl.DateTimeFormat("cs-CZ", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test.describe("mobile web smoke", () => {
  test("renders the configuration guard without runtime secrets", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByText("Mobile configuration required", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("EXPO_PUBLIC_SUPABASE_URL", { exact: false }),
    ).toBeVisible();
  });

  test("renders the visual demo without a workspace name in Today", async ({
    page,
  }) => {
    await page.goto("/?demo=1");

    await expect(page.getByText("Demo režim", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Dnes" })).toBeVisible();
    await expect(
      page.getByText("Anna K.", { exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByText("Volné termíny", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Přijato", { exact: true })).toBeVisible();
    await expect(page.getByText(/^0\s*Kč$/)).toBeVisible();
  });

  test("keeps day browsing in Calendar instead of the Today header", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/?demo=1");

    await expect(page.getByRole("heading", { name: "Dnes" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Dnes" })).toHaveCSS(
      "text-align",
      "center",
    );
    await expect(
      page.getByRole("button", { name: "Předchozí den" }),
    ).toHaveCount(0);

    const yesterday = await page.evaluate(() => {
      const parts = new Intl.DateTimeFormat("en", {
        day: "numeric",
        month: "numeric",
        timeZone: "Europe/Prague",
        year: "numeric",
      }).formatToParts(new Date());
      const part = (type: Intl.DateTimeFormatPartTypes) =>
        Number(parts.find((value) => value.type === type)?.value);
      const date = new Date(
        Date.UTC(part("year"), part("month") - 1, part("day") - 1, 12),
      );
      return new Intl.DateTimeFormat("cs-CZ", {
        day: "numeric",
        month: "long",
        timeZone: "Europe/Prague",
        year: "numeric",
      }).format(date);
    });
    await page.getByRole("tab", { name: "Kalendář" }).click();
    await page.getByRole("button", { name: "Předchozí datum" }).click();
    await expect(page.getByText(yesterday, { exact: true })).toBeVisible();
    await expect(page.getByText("Denní rozvrh", { exact: true })).toBeVisible();
    await page
      .getByRole("button", { name: "Dnes", exact: true })
      .first()
      .click();
    await expect(page.getByText("Denní rozvrh", { exact: true })).toBeVisible();

    await page.getByRole("tab", { name: "Dnes" }).click();
    await expect(page.getByRole("heading", { name: "Dnes" })).toBeVisible();
    await expect(
      page.getByText("Anna K.", { exact: true }).first(),
    ).toBeVisible();
  });

  test("opens the customer directory and keeps its empty state contained on mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Klienti" }).click();

    await expect(page.getByRole("heading", { name: "Klienti" })).toBeVisible();
    await expect(
      page.getByText("Zatím nemáte žádné klienty.", { exact: false }),
    ).toBeVisible();
    await expect(page.getByText("Noví", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Vracejí se", { exact: true })).toHaveCount(0);
    await expect(
      page.getByText("Dlouho nepřišli", { exact: true }),
    ).toHaveCount(0);

    for (const width of [320, 430]) {
      await page.setViewportSize({ width, height: 812 });
      const hasHorizontalOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 1,
      );
      expect(hasHorizontalOverflow).toBe(false);
    }
  });

  test("keeps the Finance month snapshot focused and moves secondary metrics behind details", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Finance" }).click();

    await expect(page.getByText("Přijato", { exact: true })).toBeVisible();
    await expect(page.getByText("Očekává se", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Dokončené rezervace", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Zobrazit podrobnosti" }),
    ).toBeVisible();
    await expect(
      page.getByText("Nadcházející rezervace", { exact: true }),
    ).toHaveCount(0);

    await page.getByRole("button", { name: "Zobrazit podrobnosti" }).click();
    await expect(
      page.getByText("Nadcházející rezervace", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Skrýt podrobnosti" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Období" }).click();
    await expect(page.getByText("Od", { exact: true })).toBeVisible();
    await expect(page.getByText("Do", { exact: true })).toBeVisible();
    for (const width of [320, 430]) {
      await page.setViewportSize({ width, height: 812 });
      const hasHorizontalOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth + 1,
      );
      expect(hasHorizontalOverflow).toBe(false);
      await test.info().attach(`finance-range-${width}`, {
        body: await page.screenshot(),
        contentType: "image/png",
      });
    }
  });

  test("opens Profile from the five bottom tabs at a narrow viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/?demo=1");

    await expect(page.getByRole("tab")).toHaveCount(5);
    for (const label of ["Dnes", "Kalendář", "Klienti", "Finance", "Profil"]) {
      await expect(page.getByRole("tab", { name: label })).toBeVisible();
    }
    await expect(page.getByRole("tab", { name: "Finance" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Profil", exact: true }),
    ).toHaveCount(0);

    const tabTargets = await page.getByRole("tab").evaluateAll((tabs) =>
      tabs.map((tab) => {
        const bounds = tab.getBoundingClientRect();
        return {
          height: bounds.height,
          left: bounds.left,
          right: bounds.right,
          width: bounds.width,
        };
      }),
    );
    for (const target of tabTargets) {
      expect(target.width).toBeGreaterThanOrEqual(44);
      expect(target.height).toBeGreaterThanOrEqual(44);
      expect(target.left).toBeGreaterThanOrEqual(0);
      expect(target.right).toBeLessThanOrEqual(320);
    }

    await page.getByRole("tab", { name: "Profil" }).click();
    await expect(page.getByRole("heading", { name: "Profil" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Profil" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await page.getByRole("tab", { name: "Klienti" }).click();
    await expect(page.getByRole("heading", { name: "Klienti" })).toBeVisible();
    await page.getByRole("tab", { name: "Profil" }).click();
    await expect(page.getByRole("heading", { name: "Profil" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Zpět" })).toHaveCount(0);
    await page.getByRole("tab", { name: "Dnes" }).click();
    await expect(page.getByRole("heading", { name: "Dnes" })).toBeVisible();

    const navigationLabelSizes = await page
      .getByRole("tab")
      .evaluateAll((tabs) =>
        tabs.map((tab) => {
          const label = tab.getAttribute("aria-label");
          const labelNode = Array.from(tab.querySelectorAll("*"))
            .filter((node) => node.childElementCount === 0)
            .find((node) => node.textContent?.trim() === label);
          return labelNode
            ? Number.parseFloat(getComputedStyle(labelNode).fontSize)
            : 0;
        }),
      );
    expect(navigationLabelSizes).toHaveLength(5);
    expect(navigationLabelSizes.every((size) => size >= 11)).toBe(true);
  });

  test("gives visible feedback when starting a new booking", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await page.getByRole("button", { name: "Nová rezervace" }).click();

    await expect(
      page.getByText(
        "Formulář pro vytvoření rezervace bude přidán v dalším kroku MVP.",
      ),
    ).toBeVisible();
  });

  test("shows language and public booking link directly on Profile", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Profil" }).click();

    await expect(page.getByText("Jazyk", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Veřejný odkaz pro rezervace", { exact: true }),
    ).toBeVisible();
  });

  test("shows key Profile sections without opening settings on narrow screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Profil", exact: true }).click();

    await expect(page.getByRole("button", { name: "Služby: 1" })).toBeVisible();
    await expect(page.getByRole("radiogroup").getByRole("radio")).toHaveCount(
      5,
    );
    await expect(page.getByText("Veřejný odkaz pro rezervace")).toBeVisible();

    const profileFits = await page
      .locator("body")
      .evaluate(
        (body) => body.scrollWidth <= document.documentElement.clientWidth,
      );
    expect(profileFits).toBe(true);
  });

  test("saves the Ukrainian locale across reloads without narrow-screen overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Profil", exact: true }).click();
    await expect(page.getByRole("radiogroup").getByRole("radio")).toHaveCount(
      5,
    );
    const localePickerFits = await page
      .getByRole("radiogroup")
      .evaluate(
        (group) =>
          group.getBoundingClientRect().right <=
          document.documentElement.clientWidth,
      );
    expect(localePickerFits).toBe(true);
    await page.getByRole("radio", { name: "UA" }).click();

    await expect(page.getByText("Мова", { exact: true })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "uk");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "uk");
    await expect(page.getByRole("tab", { name: "Профіль" })).toBeVisible();
  });

  test("opens a searchable, categorized service catalog from Profile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Profil" }).click();

    const servicesEntry = page.getByRole("button", { name: "Služby: 1" });
    await expect(servicesEntry).toBeVisible();
    await servicesEntry.click();

    await expect(page.getByRole("heading", { name: "Služby" })).toBeVisible();
    await expect(page.getByText("Gel manicure", { exact: true })).toBeVisible();
    // Edit and archive live in a sheet behind the row's pencil button.
    await page
      .getByRole("button", { name: "Akce se službou: Gel manicure" })
      .click();
    await expect(
      page.getByRole("button", { name: "Archivovat" }),
    ).toBeVisible();
    const editAction = page.getByRole("button", { name: "Upravit" });
    await editAction.click();
    await page.getByRole("button", { name: "Zadat překlady ručně" }).click();
    await expect(
      page.getByLabel("Název služby · English", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Zrušit" }).first().click();

    const activeFilter = page.getByRole("tab", { name: "Aktivní" });
    const archivedFilter = page.getByRole("tab", { name: "Archiv" });
    await archivedFilter.click();
    await expect(page.getByText("Archiv služeb je prázdný.")).toBeVisible();
    await activeFilter.click();
    await expect(page.getByText("Gel manicure", { exact: true })).toBeVisible();

    await expect(page.getByRole("heading", { name: "Manikúra" })).toBeVisible();

    const search = page.getByRole("textbox", {
      name: "Hledat podle názvu, popisu nebo kategorie",
    });
    await search.fill("clean finish");
    await expect(page.getByText("Gel manicure", { exact: true })).toBeVisible();
    await search.fill("no matching service");
    await expect(
      page.getByText("Žádné služby nebyly nalezeny.", { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Zrušit filtry" }).click();
    await expect(search).toHaveValue("");
    await expect(page.getByText("Gel manicure", { exact: true })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);

    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.getByText("Gel manicure", { exact: true })).toBeVisible();
    const hasWideHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    );
    expect(hasWideHorizontalOverflow).toBe(false);
  });

  test("renders the day calendar timeline and its empty-slot action", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Kalendář" }).click();

    await expect(page.getByText("Denní rozvrh", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: /08:00, Klepnutím vytvoříte rezervaci/,
      }),
    ).toBeVisible();
    await expect(page.getByText("Anna K.", { exact: true })).toBeVisible();

    // Pick a future date so the demo still works after the current day's
    // morning slots have passed.
    await page.getByRole("button", { name: "Následující datum" }).click();

    await page
      .getByRole("button", {
        name: /08:00, Klepnutím vytvoříte rezervaci/,
      })
      .click();
    await expect(
      page.getByRole("heading", { name: "Vyberte čas začátku" }),
    ).toBeVisible();
    await expect(page.getByRole("tab", { name: "Rezervace" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("tab", { name: "Přestávka" })).toBeDisabled();
    await page.getByRole("button", { name: "Nová rezervace" }).last().click();
    await expect(
      page.getByText(
        "Formulář pro vytvoření rezervace bude přidán v dalším kroku MVP.",
      ),
    ).toBeVisible();
  });

  test("switches the calendar to a weekly schedule", async ({ page }) => {
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Kalendář" }).click();
    await page.getByRole("tab", { name: "Týden" }).click();

    await expect(page.getByText("Týden", { exact: true }).last()).toBeVisible();
    await expect(page.getByText("Anna K.", { exact: true })).toBeVisible();
    await expect(page.getByText("Maria P.", { exact: true })).toBeVisible();
    await expect(page.getByText("Sofia R.", { exact: true })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test("uses a large weekly time target with quarter-hour choices", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Kalendář" }).click();
    await page.getByRole("tab", { name: "Týden" }).click();

    const slotGroup = page.getByRole("button", { name: /11:00–12:00/ }).first();
    const target = await slotGroup.boundingBox();

    expect(target?.height).toBeGreaterThanOrEqual(44);

    await slotGroup.click({ position: { x: 12, y: 12 } });
    await expect(page.getByRole("radio", { name: "11:00" })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await page.getByRole("button", { name: "Zrušit", exact: true }).click();
    await slotGroup.click({
      position: { x: 12, y: target ? target.height - 12 : 36 },
    });
    await expect(page.getByRole("radio", { name: "11:00" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await page.getByRole("radio", { name: "11:30" }).click();
    await expect(page.getByRole("radio", { name: "11:30" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  test("keeps pauses in the timeline without a separate personal blocks list", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Kalendář", exact: true }).click();

    await expect(page.getByText("Osobní bloky", { exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByRole("button", { name: "Smazat Oběd" })).toHaveCount(
      0,
    );
  });

  test("keeps all calendar modes on one row at a narrow viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Kalendář" }).click();

    const modeTabs = page.getByRole("tablist").first().getByRole("tab");
    await expect(modeTabs).toHaveCount(3);
    const tops = await modeTabs.evaluateAll((elements) =>
      elements.map((element) => element.getBoundingClientRect().top),
    );
    expect(new Set(tops).size).toBe(1);
  });

  test("selecting a month date shows its card and opens the day from it", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Kalendář" }).click();
    await page.getByRole("tab", { name: "Měsíc" }).click();
    const fourteenth = new Date(monthStart(0));
    // Today is preselected and a second tap on the selected day opens it, so
    // pick another day when the test runs on the 14th.
    fourteenth.setDate(new Date().getDate() === 14 ? 15 : 14);
    const fourteenthLabel = czechDate(fourteenth);
    await page
      .getByRole("button", { name: new RegExp(escapeRegExp(fourteenthLabel)) })
      .first()
      .click();
    const card = page.getByTestId("calendar-month-day-card");
    await expect(card).toBeVisible();
    await expect(
      card.getByText(fourteenthLabel, { exact: true }),
    ).toBeVisible();
    await card.getByRole("button", { name: "Otevřít den" }).click();
    await expect(card).toBeHidden();
    await expect(
      page.getByText(fourteenthLabel, { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Denní rozvrh", { exact: true })).toBeVisible();
  });

  test("shows one month at a time and turns it with the arrows", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Kalendář" }).click();
    await page.getByRole("tab", { name: "Měsíc" }).click();
    const grid = page.getByTestId("calendar-month-grid");
    await expect(
      grid.getByText(czechMonth(monthStart(0)), { exact: true }),
    ).toBeVisible();
    await expect(
      grid.getByText(czechMonth(monthStart(1)), { exact: true }),
    ).toHaveCount(0);

    await page.getByRole("button", { name: "Následující měsíc" }).click();
    await expect(
      grid.getByText(czechMonth(monthStart(1)), { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Předchozí měsíc" }).click();
    await page.getByRole("button", { name: "Předchozí měsíc" }).click();
    await expect(
      grid.getByText(czechMonth(monthStart(-1)), { exact: true }),
    ).toBeVisible();

    // A second tap on the selected day opens it.
    const firstOfMonthLabel = czechDate(monthStart(-1));
    const firstOfMonth = page
      .getByRole("button", {
        name: new RegExp(`^${escapeRegExp(firstOfMonthLabel)}`),
      })
      .first();
    await firstOfMonth.click();
    await expect(
      page
        .getByTestId("calendar-month-day-card")
        .getByText(firstOfMonthLabel, { exact: true }),
    ).toBeVisible();
    await firstOfMonth.click();
    await expect(page.getByText("Denní rozvrh", { exact: true })).toBeVisible();
  });

  test("keeps month date targets at least 44 by 44 on a narrow viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Kalendář" }).click();
    await page.getByRole("tab", { name: "Měsíc" }).click();
    await expect(page.getByTestId("calendar-month-grid")).toBeVisible();

    const target = await page
      .getByTestId(
        `calendar-month-day-${monthStart(0).toISOString().slice(0, 8)}01`,
      )
      .first()
      .boundingBox();

    expect(target?.width).toBeGreaterThanOrEqual(44);
    expect(target?.height).toBeGreaterThanOrEqual(44);
  });

  test("selects a day from the week strip without leaving week view", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Kalendář" }).click();
    await page.getByRole("tab", { name: "Týden" }).click();

    const weekDays = page.getByTestId("calendar-week-date");
    await expect(weekDays).toHaveCount(7);
    // The selected day shows its date in a filled accent circle.
    const hasFilledDate = (day: Element) =>
      Array.from(day.querySelectorAll("div")).some(
        (node) =>
          getComputedStyle(node).backgroundColor === "rgb(23, 87, 63)" &&
          getComputedStyle(node).width === "32px",
      );
    const selectedFlags = await weekDays.evaluateAll((days, fn) => {
      const check = new Function(`return (${fn})`)() as (
        day: Element,
      ) => boolean;
      return days.map(check);
    }, hasFilledDate.toString());
    expect(selectedFlags.filter(Boolean)).toHaveLength(1);
    const targetIndex = selectedFlags.indexOf(false);
    await weekDays.nth(targetIndex).click();

    await expect(weekDays).toHaveCount(7);
    const flagsAfter = await weekDays.evaluateAll((days, fn) => {
      const check = new Function(`return (${fn})`)() as (
        day: Element,
      ) => boolean;
      return days.map(check);
    }, hasFilledDate.toString());
    expect(flagsAfter.indexOf(true)).toBe(targetIndex);
  });

  test("keeps the free-slots shortcut on Today, not in Calendar", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?demo=1");
    await expect(
      page.getByRole("button", { name: "Volné termíny" }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Kalendář" }).click();
    await expect(
      page.getByRole("button", { name: "Volné termíny" }),
    ).toHaveCount(0);
  });

  test("opens free slots from Today with the selected date and continues to booking entry", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.addInitScript(() => {
      Object.defineProperty(window.navigator, "share", {
        configurable: true,
        value: async (content: { files?: File[]; text?: string }) => {
          window.localStorage.setItem("sharedSchedule", content.text ?? "");
          window.localStorage.setItem(
            "sharedScheduleImageType",
            content.files?.[0]?.type ?? "",
          );
        },
      });
      Object.defineProperty(window.navigator, "canShare", {
        configurable: true,
        value: (content: { files?: File[] }) => Boolean(content.files?.length),
      });
    });
    await page.goto("/?demo=1");

    const selectedDate = await page.evaluate(() => {
      const parts = new Intl.DateTimeFormat("en", {
        day: "numeric",
        month: "numeric",
        timeZone: "Europe/Prague",
        year: "numeric",
      }).formatToParts(new Date());
      const part = (type: Intl.DateTimeFormatPartTypes) =>
        Number(parts.find((value) => value.type === type)?.value);
      const date = new Date(
        Date.UTC(part("year"), part("month") - 1, part("day"), 12),
      );
      return new Intl.DateTimeFormat("cs-CZ", {
        day: "numeric",
        month: "long",
        timeZone: "Europe/Prague",
        year: "numeric",
      }).format(date);
    });
    await expect(page.getByRole("heading", { name: "Dnes" })).toBeVisible();

    const freeSlotsButton = page.getByRole("button", {
      name: "Volné termíny",
    });
    await expect(freeSlotsButton).toBeVisible();
    const freeSlotsButtonSize = await freeSlotsButton.boundingBox();
    expect(freeSlotsButtonSize?.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByText("Volné termíny", { exact: true })).toHaveCSS(
      "color",
      "rgb(23, 87, 63)",
    );
    const freeSlotsButtonBox = await freeSlotsButton.boundingBox();
    const summaryBox = await page
      .getByText("Rezervace", { exact: true })
      .boundingBox();
    expect(freeSlotsButtonBox?.y).toBeGreaterThan(summaryBox?.y ?? 0);
    await freeSlotsButton.click();
    await expect(page.getByRole("tab", { name: "Sdílet" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(
      page.getByRole("button", { name: "Sdílet rozvrh" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Sdílet rozvrh" }).click();
    await expect(
      page.getByText("Vyberte aplikaci pro odeslání rozvrhu."),
    ).toBeVisible();
    const sharedSchedule = await page.evaluate(() =>
      window.localStorage.getItem("sharedSchedule"),
    );
    expect(sharedSchedule).toContain("?slug=elena-beauty");
    expect(
      await page.evaluate(() =>
        window.localStorage.getItem("sharedScheduleImageType"),
      ),
    ).toBe("image/png");
    await page.getByRole("tab", { name: "Najít a objednat" }).click();
    await expect(
      page.getByRole("button", { name: "Objednat klienta" }),
    ).toBeVisible();
    // No service is preselected: dates appear only after the master picks one.
    await expect(
      page.getByText("Nejdřív vyberte službu, pak ukážeme volné časy.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText("Dostupné dny", { exact: true })).toHaveCount(
      0,
    );
    await page
      .getByRole("button", { name: "Vyberte službu: Vyberte službu" })
      .click();
    await page.getByRole("button", { name: /^Gel manicure/ }).click();
    await expect(page.getByText("Dostupné dny", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: selectedDate, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByText("Gel manicure", { exact: true }).first(),
    ).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    );
    expect(hasHorizontalOverflow).toBe(false);

    await page.getByRole("button", { name: "Zrušit" }).click();
    await expect(page.getByRole("heading", { name: "Dnes" })).toBeVisible();

    await page.getByRole("button", { name: "Volné termíny" }).click();
    await expect(
      page.getByRole("tab", { name: "Najít a objednat" }),
    ).toHaveAttribute("aria-selected", "false");
    await expect(page.getByRole("tab", { name: "Sdílet" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByRole("tab", { name: "Najít a objednat" }).click();
    await page
      .getByRole("button", { name: "Vyberte službu: Vyberte službu" })
      .click();
    await page.getByRole("button", { name: /^Gel manicure/ }).click();
    await page.getByRole("button", { name: "11:00", exact: true }).click();
    await page.getByRole("button", { name: "Objednat klienta" }).click();

    await expect(
      page.getByText(
        "Formulář pro vytvoření rezervace bude přidán v dalším kroku MVP.",
      ),
    ).toBeVisible();
  });

  test("shares one branded image for the next two weeks without choosing a service", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      Object.defineProperty(window.navigator, "share", {
        configurable: true,
        value: async (content: { files?: File[]; text?: string }) => {
          window.localStorage.setItem("sharedSchedule", content.text ?? "");
          window.localStorage.setItem(
            "sharedScheduleImageType",
            content.files?.[0]?.type ?? "",
          );
        },
      });
      Object.defineProperty(window.navigator, "canShare", {
        configurable: true,
        value: (content: { files?: File[] }) => Boolean(content.files?.length),
      });
    });
    await page.goto("/?demo=1");
    await page.getByRole("button", { name: "Volné termíny" }).click();
    await expect(
      page.getByRole("tab", { name: "Najít a objednat" }),
    ).toHaveAttribute("aria-selected", "false");
    await expect(page.getByRole("tab", { name: "Sdílet" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByText("EB", { exact: true })).toBeVisible();
    await expect(page.getByText("Elena Beauty", { exact: true })).toBeVisible();
    await expect(
      page.getByText("Volné termíny na příštích 14 dní.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Služba", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Obrázek" })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Text", exact: true }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Sdílet rozvrh" }).click();
    await expect
      .poll(() =>
        page.evaluate(() => window.localStorage.getItem("sharedSchedule")),
      )
      .toContain("?slug=elena-beauty");
    await expect
      .poll(() =>
        page.evaluate(() =>
          window.localStorage.getItem("sharedScheduleImageType"),
        ),
      )
      .toBe("image/png");
    await expect(
      page.getByText("Vyberte aplikaci pro odeslání rozvrhu."),
    ).toBeVisible();
  });

  test("keeps calendar view selection distinct from primary actions", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Kalendář" }).click();

    const dayTab = page.getByRole("tab", { name: "Den", exact: true });
    await expect(dayTab).toHaveCSS("border-color", "rgb(23, 87, 63)");
    await expect(dayTab).toHaveCSS("background-color", "rgb(228, 239, 234)");

    const previousDate = page.getByRole("button", {
      name: "Předchozí datum",
    });
    const arrowSize = await previousDate.boundingBox();
    expect(arrowSize?.width).toBeGreaterThanOrEqual(44);
    expect(arrowSize?.height).toBeGreaterThanOrEqual(44);
    await expect(previousDate).not.toHaveCSS(
      "background-color",
      "rgb(23, 87, 63)",
    );
  });
  test("renders the public booking URL as an actionable profile link", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Profil", exact: true }).click();

    await expect(
      page.getByText("http://localhost:3000/?slug=elena-beauty", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Otevřít rezervační stránku" }),
    ).toBeVisible();
  });
  test("keeps service editor fields vertically separated", async ({ page }) => {
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Profil", exact: true }).click();
    await page.getByRole("button", { name: "Služby: 1" }).click();
    await page.getByRole("button", { name: "Přidat službu" }).click();

    await expect(
      page.getByText("Vytvořit službu", { exact: true }),
    ).toBeVisible();

    const descriptionInput = page.getByLabel("Popis", { exact: true });
    const spacing = await descriptionInput.evaluate((input) => {
      const durationLabel = Array.from(document.querySelectorAll("*")).find(
        (element) =>
          element.childElementCount === 0 &&
          element.textContent?.trim() === "Délka *",
      );
      if (!durationLabel) return null;

      const descriptionRect = input.getBoundingClientRect();
      const durationRect = durationLabel.getBoundingClientRect();
      return durationRect.top - descriptionRect.bottom;
    });

    expect(spacing).not.toBeNull();
    expect(spacing).toBeGreaterThan(4);
  });
});

test.describe("screen transitions", () => {
  test.use({ reducedMotion: "no-preference" });

  test("fades every tab in without a flash and leaves it fully shown", async ({
    page,
  }) => {
    await page.goto("/?demo=1");
    await expect(page.getByRole("heading", { name: "Dnes" })).toBeVisible();

    for (const tab of ["Kalendář", "Klienti", "Finance", "Profil", "Dnes"]) {
      const opacities = await page.evaluate(async (label) => {
        const button = [
          ...document.querySelectorAll<HTMLElement>('[role="tab"]'),
        ].find((item) => item.getAttribute("aria-label") === label);
        // The screen's own opacity is the product of its ancestors' ones.
        const readOpacity = () => {
          const heading = [
            ...document.querySelectorAll<HTMLElement>('h1,h2,[role="heading"]'),
          ].find((item) => item.offsetParent && item.textContent === label);
          if (!heading) return null;
          let opacity = 1;
          for (
            let node: HTMLElement | null = heading;
            node;
            node = node.parentElement
          ) {
            opacity *= Number(getComputedStyle(node).opacity);
          }
          return opacity;
        };
        const samples: number[] = [];
        button?.click();
        const startedAt = performance.now();
        while (performance.now() - startedAt < 1500) {
          await new Promise(requestAnimationFrame);
          const opacity = readOpacity();
          if (opacity !== null) samples.push(opacity);
          if (opacity === 1) break;
        }
        return samples;
      }, tab);

      expect(opacities[0], `${tab}: first frame`).toBeLessThan(1);
      expect(opacities.at(-1), `${tab}: last frame`).toBe(1);
      expect(opacities, `${tab}: only fades in`).toEqual(
        [...opacities].sort((left, right) => left - right),
      );
    }
  });

  test("opens a tab at its top after the previous one was scrolled", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await page.goto("/?demo=1");
    await page.getByRole("tab", { name: "Profil" }).click();
    await page
      .getByRole("button", { name: "Odhlásit" })
      .scrollIntoViewIfNeeded();
    await page.getByRole("tab", { name: "Kalendář" }).click();

    await expect(
      page.getByRole("heading", { name: "Kalendář" }),
    ).toBeInViewport();
  });
});
