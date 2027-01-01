# PINAKK commerce platform implementation roadmap

PINAKK will use common, proven marketplace workflows (not copied branding or proprietary code).

## Current codebase baseline (verified 2027-01-01)
- Next.js 16 / React 19 / MongoDB (Mongoose).
- Product catalogue supports SKU, barcode, images, variants, stock and admin editing.
- Checkout recalculates price, tax, coupon and shipping on the server; stock is reserved transactionally and recorded in StockMovement.
- Customer account lists orders and can track delivery; order status refreshes periodically.
- Admin can manage products, orders and delivery assignments.
- Delivery partner has available-order acceptance, decline, start-delivery and delivered actions.
- Razorpay create/verify endpoints exist, but online payments are disabled unless PINAKK_ONLINE_PAYMENTS_ENABLED=true and checkout currently creates COD/pay-at-store orders.
- Existing user roles are customer and delivery; there is no full seller/vendor role.
- Payment/refund records exist, but a complete customer return/refund request workflow and seller settlement system are not yet complete.

## Phases
### Phase 1 — Order lifecycle and customer trust
- [x] Customer cancellation for eligible unpaid orders; restore stock once in the same MongoDB transaction.
- [x] Delivery partner accept/decline/start/delivered flow.
- [x] Customer order status refresh.
- [ ] Persistent order event timeline with actor and timestamp.
- [ ] Customer order detail page with item-level shipment and payment information.
- [ ] Delivery OTP verification and failed-delivery/re-attempt workflow.
- [ ] Return/replacement request and admin decision workflow.
- [ ] Refund initiation, gateway reconciliation and refund status visibility.

### Phase 2 — Checkout and payments
- [ ] Enable and test Razorpay only after verified webhook/capture reconciliation and idempotency are complete.
- [ ] Payment retries, duplicate callback protection, COD collection reconciliation.
- [ ] Address book, serviceability checks, delivery slots and clear fee/tax breakdown.
- [ ] Order confirmation and status email/SMS/WhatsApp notifications with retry logs.

### Phase 3 — Marketplace seller operations
- [ ] Seller onboarding, KYC, approval and seller-specific permissions.
- [ ] Seller catalogue, product variants, SKU/barcode, bulk import and price/stock updates.
- [ ] Seller-specific order queues and packing/dispatch SLA.
- [ ] Commission, settlement ledger, payout requests, refunds/chargebacks and reconciliation.
- [ ] Multi-seller cart splitting and shipment grouping if multiple sellers are enabled.

### Phase 4 — Discovery and conversion
- [ ] Search indexing, autocomplete, typo tolerance, category/brand/price/availability filters.
- [ ] Sort by relevance, price, newest and popularity.
- [ ] Wishlist persistence, recently viewed, compare products and saved carts.
- [ ] Ratings/reviews moderation, verified-purchase eligibility and helpfulness.
- [ ] Coupons, campaigns, bundles and offer eligibility with server-side validation.

### Phase 5 — Admin, operations and reliability
- [ ] Role/permission matrix, staff accounts and audit log for sensitive changes.
- [ ] Inventory reconciliation, low-stock alerts, purchase orders and supplier ledger.
- [ ] Order, payment, refund, returns, sales, tax and profit reports.
- [ ] Customer support tickets, dispute resolution and notification centre.
- [ ] Automated tests for stock races, order transitions, payment idempotency and refund paths.
- [ ] End-to-end tests across customer, admin, seller and delivery roles.

## Non-negotiable safeguards
- Never trust cart prices, discounts, shipping or tax supplied by the browser.
- Never decrement or restore stock outside an atomic, idempotent order transaction.
- Never mark a payment paid from a browser redirect alone.
- Never cancel a captured payment without a recorded refund workflow.
- Never allow one seller/delivery account to mutate another party's records.
- Never publish invented stock, ratings, delivery promises or product data.
