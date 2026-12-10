# Plan offer: charge the offer price

The portal now shows a plan's offer price as **the price the user pays**. Example: Essential Monthly with
`price_monthly: 149` and `discount_price_monthly: 99` shows ~~₹149~~ **₹99**, "You save ₹50". The buy button and
checkout also say ₹99.

Your earlier note said the order still charges `price_monthly` / `price_yearly`. That now has to change, or a user
who sees ₹99 is charged ₹149.

## What the order must charge

When the plan's offer is on (`offer_valid` is true and the cycle's discount price is above 0 and below the plan's own
price), the order (Razorpay amount, GST breakdown, invoice) is built from the cycle's discount price:

| Cycle | Charge |
|---|---|
| monthly | `discount_price_monthly` if `0 < discount_price_monthly < price_monthly`, else `price_monthly` |
| yearly | `discount_price_yearly` if `0 < discount_price_yearly < price_yearly`, else `price_yearly` |

The portal still sends only `plan_id` and `billing_cycle`; it never sends an amount. Please also apply the same base
in:

- **Promo-code validation** (`final_amount`, `discount_amount`, GST figures): a promo applies on top of the offer price.
- **Upgrade / switch pricing**, if it reads the plan price.

## Rules the portal follows

- A discount price of 0, missing, or not below the plan's own price means no offer. The plan's own price is shown and
  charged.
- `offer_text` is shown only when present. Please keep sending it as null when `offer_valid` is false.

## Check

- With Essential at 149 / offer 99: the checkout order amount is ₹99, GST included, and Razorpay shows ₹99.
- With the offer off (`offer_valid: false` or discount 0): the order is ₹149.
- A 10% promo on the ₹99 offer: about ₹89.
