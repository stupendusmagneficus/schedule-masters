import { describe, expect, it, vi } from "vitest";

import {
  buildListPriceAmounts,
  editLinePriceDraft,
  getLinePrice,
  saveLineListPrices,
  setLinePrice,
  toLinePriceDraft,
} from "./linePrice";

const draft = toLinePriceDraft({ listPrice: 1200, price: 1200 });
const none = { listPrices: {}, priceOverrides: {} };
const manicure = { id: "manicure", price_amount: 1200 };
const design = { id: "design", price_amount: 300 };

describe("editLinePriceDraft", () => {
  it("sets the total from the percent", () => {
    expect(editLinePriceDraft(draft, "percent", "50")).toEqual({
      draft: { percent: "50", price: "1200", total: "600" },
      line: { listPrice: 1200, price: 600 },
    });
    expect(editLinePriceDraft(draft, "percent", "12,5").line?.price).toBe(1050);
  });

  it("sets the percent from the total", () => {
    expect(editLinePriceDraft(draft, "total", "1000")).toEqual({
      draft: { percent: "16.67", price: "1200", total: "1000" },
      line: { listPrice: 1200, price: 1000 },
    });
    expect(editLinePriceDraft(draft, "total", "0").draft.percent).toBe("100");
    expect(editLinePriceDraft(draft, "total", "1200").draft.percent).toBe("");
  });

  it("keeps the percent when the price changes", () => {
    const half = editLinePriceDraft(draft, "percent", "50").draft;
    expect(editLinePriceDraft(half, "price", "1500")).toEqual({
      draft: { percent: "50", price: "1500", total: "750" },
      line: { listPrice: 1500, price: 750 },
    });
  });

  it("clears the discount with an empty or zero percent", () => {
    const half = editLinePriceDraft(draft, "percent", "50").draft;
    expect(editLinePriceDraft(half, "percent", "").line?.price).toBe(1200);
    expect(editLinePriceDraft(half, "percent", "0").line?.price).toBe(1200);
  });

  it("rejects values that make no valid price", () => {
    expect(editLinePriceDraft(draft, "percent", "101").line).toBeNull();
    expect(editLinePriceDraft(draft, "percent", "abc").line).toBeNull();
    expect(editLinePriceDraft(draft, "price", "").line).toBeNull();
    expect(editLinePriceDraft(draft, "total", "").line).toBeNull();
    expect(editLinePriceDraft(draft, "total", "1300").line).toBeNull();
  });
});

describe("line price overrides", () => {
  it("stores a discount and drops it again", () => {
    const discounted = setLinePrice(none, manicure, {
      listPrice: 1200,
      price: 600,
    });
    expect(discounted).toEqual({
      listPrices: { manicure: 1200 },
      priceOverrides: { manicure: 600 },
    });
    expect(getLinePrice(manicure, discounted)).toEqual({
      listPrice: 1200,
      price: 600,
    });
    expect(
      setLinePrice(discounted, manicure, { listPrice: 1200, price: 1200 }),
    ).toEqual(none);
  });

  it("keeps a raised price that is discounted back to the catalog price", () => {
    const line = { listPrice: 2400, price: 1200 };
    expect(getLinePrice(manicure, setLinePrice(none, manicure, line))).toEqual(
      line,
    );
  });

  it("lists prices before discount only when a line has a discount", () => {
    expect(buildListPriceAmounts([manicure, design], none)).toBeUndefined();
    expect(
      buildListPriceAmounts(
        [manicure, design],
        setLinePrice(none, manicure, { listPrice: 1200, price: 600 }),
      ),
    ).toEqual([1200, 300]);
  });
});

describe("saveLineListPrices", () => {
  it("sends the prices for every visit and reports a failure", async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: 2, error: null })
      .mockResolvedValueOnce({ data: null, error: { message: "denied" } });
    const client = { rpc } as unknown as Parameters<
      typeof saveLineListPrices
    >[0];
    await saveLineListPrices(client, "w", ["a", "b"], [1200, 300]);
    expect(rpc).toHaveBeenCalledWith(
      "set_master_appointment_line_list_prices",
      {
        p_appointment_ids: ["a", "b"],
        p_list_prices: [1200, 300],
        p_workspace_id: "w",
      },
    );
    await expect(saveLineListPrices(client, "w", ["a"], [1])).rejects.toThrow(
      "denied",
    );
  });
});
