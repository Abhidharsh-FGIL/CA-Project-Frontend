import { describe, expect, it } from 'vitest';
import { discountLabel, offerChanges, offerFromForm, offerFromPlan, offerProblem, offerToForm, planSaveError } from './plan-offer';

const prices = { monthly: 499, yearly: 4999 };
const form = (patch = {}) => ({ discount_price_monthly: '', discount_price_yearly: '', offer_valid: false, offer_text: '', ...patch });

describe('plan offer', () => {
  it('reads a plan without the fields as no offer, and keeps the text while the offer is off', () => {
    expect(offerFromPlan({})).toEqual({ discount_price_monthly: 0, discount_price_yearly: 0, offer_valid: false, offer_text: null });
    const f = offerToForm(offerFromPlan({ discount_price_monthly: 399, offer_valid: false, offer_text: 'Diwali offer' }));
    expect(f).toEqual({ discount_price_monthly: '399', discount_price_yearly: '', offer_valid: false, offer_text: 'Diwali offer' });
  });

  it('sends an empty discount as 0, cleared text as null, and no yearly discount without a yearly price', () => {
    expect(offerFromForm(form({ discount_price_yearly: '3999', offer_text: '  ' }), true))
      .toEqual({ discount_price_monthly: 0, discount_price_yearly: 3999, offer_valid: false, offer_text: null });
    expect(offerFromForm(form({ discount_price_yearly: '3999' }), false).discount_price_yearly).toBe(0);
  });

  it('refuses a discount above the price, below 0, long or HTML text', () => {
    expect(offerProblem(form({ discount_price_monthly: '399' }), prices)).toBeNull();
    expect(offerProblem(form({ discount_price_monthly: '599' }), prices)).toMatch(/higher than the plan's monthly price/);
    expect(offerProblem(form({ discount_price_yearly: '-1' }), prices)).toMatch(/below 0/);
    expect(offerProblem(form({ discount_price_yearly: '9999' }), { monthly: 499, yearly: 0 })).toBeNull();
    expect(offerProblem(form({ offer_text: 'x'.repeat(201) }), prices)).toMatch(/200/);
    expect(offerProblem(form({ offer_text: '<b>Sale</b>' }), prices)).toMatch(/plain text/);
    expect(offerProblem(form({ offer_text: '30% off < 31 Dec' }), prices)).toBeNull();
  });

  it('a PATCH sends only what changed; a new plan sends everything', () => {
    const before = offerFromPlan({ discount_price_monthly: 399, offer_valid: true, offer_text: 'Sale' });
    expect(offerChanges(before, { ...before, offer_text: null })).toEqual({ offer_text: null });
    expect(offerChanges(before, before)).toEqual({});
    expect(offerChanges(null, before)).toEqual(before);
  });

  it('shows — for no discount, and the server\u2019s 422 naming the field', () => {
    expect(discountLabel(0)).toBe('—');
    expect(discountLabel(1499)).toBe('₹1,499');
    expect(planSaveError(new Error('discount_price_monthly: Input should be greater than or equal to 0'))).toBe('discount_price_monthly: Input should be greater than or equal to 0');
    expect(planSaveError(new Error(JSON.stringify([{ loc: ['body', 'offer_text'], msg: 'HTML is not allowed' }])))).toBe('offer_text: HTML is not allowed');
  });
});
