import assert from "node:assert/strict";
import test from "node:test";
import {
  parseAdminReportRange,
  sumOrderValuePaise,
  toCsvCell,
  toCsvRow,
} from "../utils/adminReport.js";

test("report date range includes the full end date in UTC", () => {
  const result = parseAdminReportRange({
    from: "2026-02-28",
    to: "2026-03-01",
  });

  assert.equal(result.error, undefined);
  assert.equal(result.data.from.toISOString(), "2026-02-28T00:00:00.000Z");
  assert.equal(result.data.to.toISOString(), "2026-03-01T00:00:00.000Z");
  assert.equal(
    result.data.endExclusive.toISOString(),
    "2026-03-02T00:00:00.000Z",
  );
});

test("report date range rejects invalid dates and reversed ranges", () => {
  assert.ok(
    parseAdminReportRange({
      from: "2026-02-30",
      to: "2026-03-01",
    }).error,
  );
  assert.ok(
    parseAdminReportRange({
      from: "2026-03-02",
      to: "2026-03-01",
    }).error,
  );
});

test("sales-period reports use the dashboard filter range", () => {
  const now = new Date("2026-03-10T12:00:00.000Z");
  const result = parseAdminReportRange({ salesRange: "7_days" }, now);

  assert.equal(result.error, undefined);
  assert.equal(result.data.from.toISOString(), "2026-03-04T00:00:00.000Z");
  assert.equal(result.data.to.toISOString(), now.toISOString());
  assert.equal(result.data.endExclusive.toISOString(), now.toISOString());
  assert.ok(parseAdminReportRange({ salesRange: "unknown" }, now).error);
});

test("CSV values quote delimiters and prevent spreadsheet formulas", () => {
  assert.equal(toCsvCell('gift, "handmade"'), '"gift, ""handmade"""');
  assert.equal(toCsvCell("=HYPERLINK(\"https://example.com\")"), '"\'=HYPERLINK(""https://example.com"")"');
  assert.equal(toCsvRow(["Order", 125.5]), '"Order","125.5"');
});

test("order value includes paid and pending manual orders, not unpaid attempts", () => {
  assert.equal(
    sumOrderValuePaise([
      {
        orderType: "payment",
        paymentStatus: "paid",
        paymentProvider: "razorpay",
        total: 45.5,
      },
      {
        orderType: "payment",
        paymentStatus: "pending",
        paymentProvider: "manual",
        status: "pending",
        total: 30,
      },
      {
        orderType: "payment",
        paymentStatus: "pending",
        paymentProvider: "razorpay",
        total: 100,
      },
      {
        orderType: "payment",
        paymentStatus: "pending",
        paymentProvider: "manual",
        status: "cancelled",
        total: 25,
      },
      {
        orderType: "demo",
        paymentStatus: "not_required",
        total: 200,
      },
    ]),
    7550,
  );
});
