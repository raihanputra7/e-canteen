export interface ItemPricing {
  unitBasePrice: number;
  unitMarkupAmount: number;
  unitBuyerPrice: number;
  subtotalBase: number;
  subtotalMarkup: number;
  subtotalBuyer: number;
}

/**
 * Computes item-level markup and buyer pricing matching the server-side
 * `create_order` RPC formula (CEIL to roundingUnit).
 */
export function calculateItemPricing(
  basePrice: number,
  quantity: number,
  markupPercent: number = 5,
  roundingUnit: number = 100,
): ItemPricing {
  const safeBase = Math.max(0, Math.round(basePrice));
  const safeQty = Math.max(1, Math.floor(quantity));
  const safeMarkup = Math.max(5, markupPercent);
  const safeUnit = Math.max(1, roundingUnit);

  const rawMarkup = (safeBase * safeMarkup) / 100;
  const unitMarkupAmount = Math.ceil(rawMarkup / safeUnit) * safeUnit;
  const unitBuyerPrice = safeBase + unitMarkupAmount;

  return {
    unitBasePrice: safeBase,
    unitMarkupAmount,
    unitBuyerPrice,
    subtotalBase: safeBase * safeQty,
    subtotalMarkup: unitMarkupAmount * safeQty,
    subtotalBuyer: unitBuyerPrice * safeQty,
  };
}

export function calculateOrderTotals(
  items: Array<{ basePrice: number; quantity: number }>,
  markupPercent: number = 5,
  roundingUnit: number = 100,
) {
  let subtotalBaseAmount = 0;
  let markupAmount = 0;
  let totalAmount = 0;

  for (const item of items) {
    const p = calculateItemPricing(
      item.basePrice,
      item.quantity,
      markupPercent,
      roundingUnit,
    );
    subtotalBaseAmount += p.subtotalBase;
    markupAmount += p.subtotalMarkup;
    totalAmount += p.subtotalBuyer;
  }

  return {
    subtotalBaseAmount,
    markupAmount,
    totalAmount,
  };
}
