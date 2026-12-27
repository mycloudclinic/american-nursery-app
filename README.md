# Garden Center PWA

## Manual Test Steps

### Procurement: Purchase Orders
1) Create PO
   - Go to `/admin/purchase-orders/new`
   - Use API client or UI (when wired) to POST `/api/admin/purchase-orders`
     with supplierId and items
   - Verify new PO appears at `/admin/purchase-orders`

2) View PO
   - Click a PO row → `/admin/purchase-orders/:id`
   - Confirm items list with ordered and received counts

3) Receive Items
   - On `/admin/purchase-orders/:id` enter quantities for items to receive
   - Submit → calls `PATCH /api/admin/purchase-orders/:id/receive`
   - Verify:
     - PO status transitions (PARTIALLY_RECEIVED or RECEIVED)
     - Inventory item created/updated with quantity and cost
     - Inventory movement recorded

### Delivery: Routes and Proof
1) Eligible Orders
   - Visit `/admin/delivery`
   - Confirm Eligible Orders list (GET `/api/delivery/eligible-orders`)

2) Create Route
   - Go to `/admin/delivery/new`
   - Pick date, optional driver, select orders
   - Submit → POST `/api/delivery/routes`
   - Verify routes render on `/admin/delivery`

3) Update Delivery Status
   - Call `PATCH /api/delivery/stops/:id/status` with status `IN_TRANSIT` → `DELIVERED`
   - Verify deliveredAt timestamp is set

4) Upload Proof
   - POST `multipart/form-data` to `/api/delivery/stops/:id/proof` with `file` and/or `signature`
   - Verify proof photo URL saved and visible in delivery notes

## Notes
- Ensure you run Prisma migrations after role enum changes:
  - `npx prisma migrate dev --name rbac_roles_procurement_delivery`
  - `npx prisma generate`
- Restart dev server to pick up enum updates.
