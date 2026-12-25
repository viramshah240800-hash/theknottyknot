const orderStatusLabels = [
  "pending",
  "successful",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "completed",
  "cancelled",
];

const salesRangeLengths = {
  "7_days": 7,
  "30_days": 30,
  "3_months": 3,
  "6_months": 6,
  "12_months": 12,
};

function finiteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function startOfUtcDay(date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

export function parseDashboardSalesRange(value = "all_time", now = new Date()) {
  if (typeof value !== "string") {
    return { error: "Choose a supported sales period." };
  }

  if (value === "all_time") {
    return {
      data: {
        range: value,
        from: null,
        groupFormat: "%Y",
        grouping: "year",
      },
    };
  }

  const length = salesRangeLengths[value];
  if (!length) {
    return { error: "Choose a supported sales period." };
  }

  if (value.endsWith("_days")) {
    const from = startOfUtcDay(now);
    from.setUTCDate(from.getUTCDate() - length + 1);
    return {
      data: {
        range: value,
        from,
        groupFormat: "%Y-%m-%d",
        grouping: "day",
      },
    };
  }

  const from = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - length + 1, 1),
  );
  return {
    data: {
      range: value,
      from,
      groupFormat: "%Y-%m",
      grouping: "month",
    },
  };
}

function getSalesPeriodKey(date, grouping) {
  if (grouping === "year") {
    return String(date.getUTCFullYear());
  }
  if (grouping === "month") {
    return `${date.getUTCFullYear()}-${String(
      date.getUTCMonth() + 1,
    ).padStart(2, "0")}`;
  }
  return date.toISOString().slice(0, 10);
}

function getSalesPeriodLabel(period, grouping) {
  if (grouping === "year") {
    return period;
  }

  const date = new Date(
    `${period}${grouping === "month" ? "-01" : ""}T00:00:00.000Z`,
  );
  return new Intl.DateTimeFormat("en-IN", {
    ...(grouping === "day"
      ? { month: "short", day: "numeric" }
      : { month: "short", year: "2-digit" }),
    timeZone: "UTC",
  }).format(date);
}

export function buildDashboardSalesTrend(
  records,
  range,
  now = new Date(),
) {
  const rangeResult = parseDashboardSalesRange(range, now);
  if (rangeResult.error) {
    throw new Error(rangeResult.error);
  }

  const { grouping, from } = rangeResult.data;
  const recordsByMonth = new Map(
    records.map((record) => [
      record._id,
      {
        sales: finiteNumber(record.sales),
        orders: finiteNumber(record.orders),
      },
    ]),
  );
  let start = from;
  if (grouping === "year") {
    if (records.length === 0) {
      return [];
    }
    const firstYear = Math.min(...records.map((record) => Number(record._id)));
    start = new Date(Date.UTC(firstYear, 0, 1));
  }

  const periods = [];
  const cursor = new Date(start);
  while (
    grouping === "day"
      ? cursor <= startOfUtcDay(now)
      : grouping === "month"
        ? cursor <= new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
        : cursor.getUTCFullYear() <= now.getUTCFullYear()
  ) {
    periods.push(new Date(cursor));
    if (grouping === "day") {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    } else if (grouping === "month") {
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    } else {
      cursor.setUTCFullYear(cursor.getUTCFullYear() + 1);
    }
  }

  return periods.map((date) => {
    const period = getSalesPeriodKey(date, grouping);
    const values = recordsByMonth.get(period) || {
      sales: 0,
      orders: 0,
    };

    return {
      period,
      label: getSalesPeriodLabel(period, grouping),
      ...values,
    };
  });
}

export function buildOrderStatusTotals(records) {
  const totalsByStatus = new Map(
    records.map((record) => [record._id, finiteNumber(record.count)]),
  );

  return orderStatusLabels.map((status) => ({
    status,
    count: totalsByStatus.get(status) || 0,
  }));
}
