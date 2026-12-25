import { parseDashboardSalesRange } from "./dashboardAnalytics.js";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function parseDate(value) {
  if (typeof value !== "string" || !datePattern.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString().slice(0, 10) === value ? date : null;
}

export function parseAdminReportRange(query, now = new Date()) {
  if (query?.salesRange !== undefined) {
    const salesRange = parseDashboardSalesRange(query.salesRange, now);
    if (salesRange.error) {
      return { error: salesRange.error };
    }

    return {
      data: {
        from: salesRange.data.from || new Date(0),
        to: now,
        endExclusive: now,
      },
    };
  }

  const from = parseDate(query?.from);
  const to = parseDate(query?.to);

  if (!from || !to) {
    return { error: "Choose a valid start and end date for the report." };
  }

  if (from > to) {
    return { error: "The report start date must be on or before its end date." };
  }

  const endExclusive = new Date(to);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

  return { data: { from, to, endExclusive } };
}

export function toCsvCell(value) {
  let text =
    value instanceof Date
      ? value.toISOString()
      : value === null || value === undefined
        ? ""
        : String(value);

  if (/^[\s]*[=+\-@]/.test(text)) {
    text = `'${text}`;
  }

  return `"${text.replaceAll('"', '""')}"`;
}

export function toCsvRow(values) {
  return values.map(toCsvCell).join(",");
}

export function isIncludedInOrderValue(order) {
  return (
    order.orderType === "payment" &&
    (order.paymentStatus === "paid" ||
      (order.paymentProvider === "manual" &&
        order.paymentStatus === "pending" &&
        order.status !== "cancelled"))
  );
}

export function sumOrderValuePaise(orders) {
  return orders.reduce(
    (sum, order) =>
      isIncludedInOrderValue(order)
        ? sum + Math.round(Number(order.total) * 100)
        : sum,
    0,
  );
}
