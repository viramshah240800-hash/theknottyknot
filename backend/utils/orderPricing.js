export const SHIPPING_COST_PAISE = 5000;

export function calculateOrderTotals(subtotalPaise) {
  const shippingPaise = SHIPPING_COST_PAISE;
  return {
    shippingPaise,
    totalPaise: subtotalPaise + shippingPaise,
  };
}
