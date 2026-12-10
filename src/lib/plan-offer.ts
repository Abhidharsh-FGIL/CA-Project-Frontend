/**
 * A plan's offer: discount prices, whether the offer is on, and a line of offer text (Admin › Plans).
 *
 * Display only — checkout still charges `price_monthly` / `price_yearly`. A discount price of 0 means "no discount";
 * the server never sends null for it, and stores null or "" as 0.
 */
export const OFFER_TEXT_MAX = 200;

export interface PlanOfferWire {
  discount_price_monthly: number;
  discount_price_yearly: number;
  offer_valid: boolean;
  offer_text: string | null;
}

/** What the editor holds: discount prices as typed, so an emptied box stays empty until saved. */
export interface PlanOfferForm {
  discount_price_monthly: string;
  discount_price_yearly: string;
  offer_valid: boolean;
  offer_text: string;
}

const money = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** The offer as the server sent it; absent fields read as "no offer". */
export function offerFromPlan(plan: Partial<PlanOfferWire> | null | undefined): PlanOfferWire {
  return {
    discount_price_monthly: money(plan?.discount_price_monthly),
    discount_price_yearly: money(plan?.discount_price_yearly),
    offer_valid: plan?.offer_valid === true,
    offer_text: typeof plan?.offer_text === 'string' ? plan.offer_text : null,
  };
}

export function offerToForm(o: PlanOfferWire): PlanOfferForm {
  return {
    discount_price_monthly: o.discount_price_monthly ? String(o.discount_price_monthly) : '',
    discount_price_yearly: o.discount_price_yearly ? String(o.discount_price_yearly) : '',
    offer_valid: o.offer_valid,
    // Kept even while the offer is off: the server returns the stored text either way.
    offer_text: o.offer_text ?? '',
  };
}

/** An empty box is 0 (no discount). */
const priceOf = (s: string): number => {
  const n = Number(s.trim());
  return s.trim() === '' || !Number.isFinite(n) ? 0 : n;
};

export function offerFromForm(f: PlanOfferForm, hasYearly: boolean): PlanOfferWire {
  const text = f.offer_text.trim();
  return {
    discount_price_monthly: priceOf(f.discount_price_monthly),
    // No yearly price, so no yearly discount.
    discount_price_yearly: hasYearly ? priceOf(f.discount_price_yearly) : 0,
    offer_valid: f.offer_valid,
    offer_text: text || null,
  };
}

/** Why the offer cannot be saved, or null. */
export function offerProblem(f: PlanOfferForm, prices: { monthly: number; yearly: number }): string | null {
  const check = (raw: string, price: number, cycle: 'monthly' | 'yearly'): string | null => {
    if (raw.trim() === '') return null;
    const n = Number(raw.trim());
    if (!Number.isFinite(n)) return `Discount price (${cycle}) must be a number.`;
    if (n < 0) return `Discount price (${cycle}) cannot be below 0.`;
    if (n > price) return `Discount price (${cycle}) ₹${n} is higher than the plan's ${cycle} price ₹${price}.`;
    return null;
  };
  const text = f.offer_text.trim();
  return (
    check(f.discount_price_monthly, prices.monthly, 'monthly') ??
    (prices.yearly > 0 ? check(f.discount_price_yearly, prices.yearly, 'yearly') : null) ??
    (text.length > OFFER_TEXT_MAX ? `Offer text is over ${OFFER_TEXT_MAX} characters.` : null) ??
    (/<\/?[a-z][^>]*>/i.test(text) ? 'Offer text must be plain text, without HTML tags.' : null)
  );
}

/** The fields that changed — the PATCH sends only those. A new plan sends all of them. */
export function offerChanges(before: PlanOfferWire | null, after: PlanOfferWire): Partial<PlanOfferWire> {
  if (!before) return after;
  const out: Partial<PlanOfferWire> = {};
  (Object.keys(after) as (keyof PlanOfferWire)[]).forEach(k => {
    if (after[k] !== before[k]) (out as any)[k] = after[k];
  });
  return out;
}

/** "—" for no discount, else "₹1,499". */
export function discountLabel(n: number): string {
  return n > 0 ? `₹${n.toLocaleString('en-IN')}` : '—';
}

/**
 * The server's 422 says which field it refused ("discount_price_monthly: Input should be greater than or equal to 0").
 * A plain FastAPI list of errors arrives as JSON text; read it into the same "field: message" form.
 */
export function planSaveError(e: unknown): string {
  const raw = e instanceof Error ? e.message : '';
  if (raw.startsWith('[')) {
    try {
      const list = JSON.parse(raw) as Array<{ loc?: unknown[]; msg?: string }>;
      const lines = list
        .map(x => {
          const field = Array.isArray(x.loc) ? x.loc.filter(p => p !== 'body').join('.') : '';
          return x.msg ? (field ? `${field}: ${x.msg}` : x.msg) : null;
        })
        .filter(Boolean);
      if (lines.length) return lines.join(' · ');
    } catch {
      /* not JSON: show as it came */
    }
  }
  return raw || 'The plan could not be saved';
}
