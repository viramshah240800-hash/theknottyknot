import assert from "node:assert/strict";
import test from "node:test";
import {
  buildDashboardSalesTrend,
  buildOrderStatusTotals,
  parseDashboardSalesRange,
} from "../utils/dashboardAnalytics.js";

test("sales trend fills selected monthly ranges and crosses year boundaries", () => {
  const trend = buildDashboardSalesTrend(
    [
      { _id: "2025-12", sales: 180, orders: 2 },
      { _id: "2026-02", sales: 75, orders: 1 },
    ],
    "6_months",
    new Date("2026-03-10T12:00:00.000Z"),
  );

  assert.deepEqual(
    trend.map(({ period, sales, orders }) => [period, sales, orders]),
    [
      ["2025-10", 0, 0],
      ["2025-11", 0, 0],
      ["2025-12", 180, 2],
      ["2026-01", 0, 0],
      ["2026-02", 75, 1],
      ["2026-03", 0, 0],
    ],
  );
});

test("daily sales ranges use UTC dates and fill days with no sales", () => {
  const range = parseDashboardSalesRange(
    "7_days",
    new Date("2026-03-10T12:00:00.000Z"),
  );
  const trend = buildDashboardSalesTrend(
    [{ _id: "2026-03-10", sales: 45, orders: 1 }],
    "7_days",
    new Date("2026-03-10T12:00:00.000Z"),
  );

  assert.equal(range.data.from.toISOString(), "2026-03-04T00:00:00.000Z");
  assert.equal(range.data.groupFormat, "%Y-%m-%d");
  assert.equal(trend.length, 7);
  assert.equal(trend[6].sales, 45);
  assert.equal(trend[0].sales, 0);
});

test("all-time sales trend groups available sales by year", () => {
  const trend = buildDashboardSalesTrend(
    [
      { _id: "2024", sales: 100, orders: 2 },
      { _id: "2026", sales: 75, orders: 1 },
    ],
    "all_time",
    new Date("2026-03-10T12:00:00.000Z"),
  );

  assert.deepEqual(
    trend.map(({ period, sales }) => [period, sales]),
    [["2024", 100], ["2025", 0], ["2026", 75]],
  );
});

test("sales range parsing rejects unsupported values", () => {
  assert.ok(parseDashboardSalesRange("forever").error);
  assert.ok(parseDashboardSalesRange(["7_days"]).error);
});

test("order status totals return all chart categories with zero defaults", () => {
  const totals = buildOrderStatusTotals([
    { _id: "pending", count: 2 },
    { _id: "delivered", count: 4 },
  ]);

  assert.deepEqual(
    totals.map(({ status, count }) => [status, count]),
    [
      ["pending", 2],
      ["successful", 0],
      ["confirmed", 0],
      ["processing", 0],
      ["shipped", 0],
      ["delivered", 4],
      ["completed", 0],
      ["cancelled", 0],
    ],
  );
});
