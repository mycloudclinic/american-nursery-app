### Garden Center PWA – Engineering Plan

Author: Engineering
Audience: Product, Design, Engineering
Last Updated: 2025-09-26

---

### 1) Vision and Scope

Deliver a modern PWA for a garden center serving both retail and wholesale customers, aligned with Apple Human Interface Guidelines (clean, minimal, responsive, motion via spring animations). Core focuses:
- Instant product discovery and purchase
- AI plant recognition tied to live inventory
- Dual pricing (retail/wholesale) with RBAC-controlled visibility
- Live inventory lifecycle with freshness and mortality tracking
- Wholesale workflows: projects, bulk ordering, terms, and delivery logistics

---

### 2) Tech Stack

- App: Next.js 14 (App Router) + React 18, TypeScript
- Styling: Tailwind CSS + shadcn/ui, Apple HIG-inspired components and motion
- PWA: next-pwa, service worker, web app manifest, runtime caching
- Auth: NextAuth.js (credentials), bcrypt for password hashing, JWT sessions
- Validation: Zod for all inputs and API contracts
- DB: PostgreSQL (Neon DB – serverless), Prisma ORM
- Media: Cloudinary for image storage/optimization/CDN
- Email: SendGrid for transactional and notification emails
- AI: Google Gemini Vision for plant recognition (with caching/fallback)

---

### 3) User Roles and RBAC

Primary user roles (app-visible):
- Guest: browse catalog, no purchase, limited features
- Customer (retail): full shopping, account, orders, wishlist
- Prospective Wholesale: can apply for wholesale; no wholesale pricing
- Wholesale Customer (approved): sees wholesale pricing, bulk tools, projects, terms
- Administrator/Manager: full control over users, content, pricing, inventory, promotions, settings
- Inventory Manager: inventory CRUD, batches, receiving, mortality logging, low-stock alerts, suppliers
- Ordering Manager (Procurement): suppliers, purchase orders, receiving, costs, forecasting
- Order Fulfillment Specialist: pick/pack/ship/pickup, labels, returns
- Wholesale Account Manager/Sales Rep: manage wholesale accounts, approvals, quotes, projects
- Customer Service Representative: customer profiles, orders, refunds, messaging
- Delivery Driver: route manifests, navigation, status updates, proof of delivery
- Content Creator/Gardening Expert: plant care guides, articles, tips

Permission groups (non-exhaustive; implemented in `src/lib/auth/rbac.ts`):
- catalog.read, catalog.write
- pricing.read, pricing.write (retail, wholesale)
- inventory.read, inventory.write, inventory.receive, inventory.mortality
- supplier.read, supplier.write
- purchaseOrder.read, purchaseOrder.write, purchaseOrder.receive
- order.read, order.fulfill, order.refund, order.manageReturns
- delivery.read, delivery.dispatch, delivery.updateStatus, delivery.proof
- wholesale.read, wholesale.approve, wholesale.manageAccounts
- user.read, user.write, role.assign
- content.read, content.write
- analytics.read

RBAC enforcement:
- Server: route handlers validate role/permissions at entry; deny by default
- Client: hide/disable actions based on session claims, never rely on client-only checks

---

### 4) Architecture Overview

- Next.js App Router: server components where possible, client components for interactivity
- API Routes under `src/app/api/*` handle domain logic; thin controllers, service layer for reuse
- Prisma for data access; Zod for input/output schema validation
- PWA service worker for offline shell, runtime caching, background sync
- Cloudinary for responsive images (srcset, format auto, quality auto)
- SendGrid for notifications; central mailer utility
- Feature flags via environment variables

Key modules:
- Authentication & RBAC
- Catalog & Pricing (dual price visibility)
- Inventory Lifecycle (batches, receiving, freshness, mortality)
- Wholesale (applications, projects, pricing, terms)
- Ordering/Procurement (suppliers, POs, receiving, landed cost)
- Orders & Fulfillment (pick/pack/ship/pickup, returns)
- Delivery (routes, stops, proof)
- Plant Recognition (AI + cache + product match)
- Content (care guides, articles)

---

### 5) Data Model (Prisma Outline)

Note: Names are indicative. Use clear indexes and referential integrity. Add soft-delete flags where required.

- User(id, email, name, hashedPassword, role, status, phone)
- Session/VerificationToken (NextAuth standard)
- WholesaleApplication(id, userId, status, businessName, taxExemptDocUrl, notes)
- Role(id, name), Permission(id, name) – if using many-to-many beyond static mapping
- Category(id, name, slug, parentId)
- Product(id, sku, slug, commonName, scientificName, description, careGuideId?, retailPrice, wholesalePrice, active)
- ProductImage(id, productId, url, isPrimary, alt)
- Supplier(id, name, contactName, email, phone, terms, notes)
- InventoryItem(id, productId, batchId?, location, quantity, quantityAllocated, status, receivedAt, healthStatus, freshnessScore)
- InventoryBatch(id, productId, supplierId, purchaseOrderId?, receivedAt, costPerUnit, quantityReceived)
- MortalityLog(id, inventoryItemId, quantity, reason, notes, occurredAt)
- PriceRule(id, scope, minQty, discountPercent, roleScope)
- Cart(id, userId), CartItem(id, cartId, productId, variantId?, quantity, unitPrice)
- Order(id, userId, status, total, netTerms?, placedAt, channel)
- OrderItem(id, orderId, productId, quantity, unitPrice, sizeLabel)
- Fulfillment(id, orderId, type, status, trackingNumber?, readyAt, shippedAt, deliveredAt)
- Return(id, orderId, reason, status)
- Project(id, wholesaleCustomerId, name, addressId, notes)
- PurchaseOrder(id, supplierId, status, placedAt, expectedAt, receivedAt, notes)
- PurchaseOrderItem(id, purchaseOrderId, productId, quantity, unitCost)
- DeliveryRoute(id, date, driverId, status)
- DeliveryStop(id, routeId, orderId, sequence, status, eta, proofPhotoUrl?, signatureData?, notes)
- Address(id, userId?, line1, line2, city, state, postalCode, country)
- ContentArticle(id, title, slug, body, authorId, publishedAt)
- PlantCareGuide(id, plantKey, light, water, soil, temp, pruning, pests, notes)
- PlantRecognitionCache(id, imageHash, plantKey, responseJson, matchedProductId?, createdAt)
- Notification(id, userId?, type, payloadJson, sentAt)

Indexes & constraints:
- Unique: Product.sku, Product.slug, Category.slug
- Foreign keys: Inventory -> Product, Batch -> Supplier/Product/PO, etc.
- Partial indexes for active products, open orders, open POs

---

### 6) API Map (Next.js API Routes)

Auth
- POST /api/auth/register – create user (+ optional wholesale application)
- POST /api/auth/signin – NextAuth credentials
- GET /api/auth/session – current session

Wholesale
- POST /api/auth/wholesale-application – submit application
- GET /api/admin/wholesale-applications – list/review (admin)
- PATCH /api/admin/wholesale-applications/:id – approve/reject (admin)

Catalog
- GET /api/products – list, filters, pagination
- GET /api/products/:id – detail
- GET /api/products/slug/:slug – detail by slug
- GET /api/categories – list tree

Inventory
- GET /api/inventory – list items/batches
- GET /api/inventory/:id – item detail
- POST /api/inventory – create/receive
- PATCH /api/inventory/:id – update
- POST /api/inventory/mortality – log mortality and decrement
- GET /api/inventory/analytics – KPIs, turnover, mortality rates

Permissions
- GET list/id/analytics: `view_inventory` (or `manage_inventory`)
- POST/PATCH: `manage_inventory`
- mortality POST: `track_mortality` (or `manage_inventory`)

Suppliers & POs
- GET/POST /api/admin/suppliers
- GET/POST /api/admin/purchase-orders
- PATCH /api/admin/purchase-orders/:id/receive – receiving

Permissions
- Suppliers GET: `view_inventory` or `manage_suppliers`
- Suppliers POST/PATCH: `manage_suppliers`
- Purchase Orders GET: `view_purchase_orders` (or `manage_inventory`)
- Purchase Orders POST: `create_purchase_orders`

Orders & Fulfillment
- GET/POST /api/orders; GET /api/orders/:id; PATCH /api/orders/:id/status
- POST /api/orders/:id/refund
- POST /api/fulfillment/:id/label – label/packing slip

Delivery
- GET/POST /api/delivery/routes
- PATCH /api/delivery/stops/:id/status – driver updates
- POST /api/delivery/stops/:id/proof – signature/photo

Permissions
- Routes GET: `view_delivery_orders`
- Routes POST: `delivery.dispatch` or `delivery.updateStatus` (or `view_delivery_orders`)
- Stop status PATCH: `delivery.updateStatus`
- Proof POST: `delivery.proof`

Plant Recognition
- POST /api/plant-recognition – analyze image, match to product(s)

Content
- GET/POST /api/content – articles, care guides (RBAC)

Conventions
- All inputs validated with Zod; respond with typed DTOs.
- Enforce RBAC server-side; return 403 for insufficient permissions.

---

### 7) PWA Setup

- Manifest: `public/manifest.json` with name, short_name, theme_color, background_color, icons, start_url, display=standalone
- Service Worker: next-pwa; strategies
  - App Shell: cache-first for static assets
  - Runtime caching: stale-while-revalidate for product list/detail, Cloudinary images
  - Offline fallback route `/offline`
  - Background Sync queue for: add-to-cart, mortality logs, delivery status updates
- Web Push: subscribe via service worker; topics: orders, delivery, promos, care reminders
- iOS Considerations: splash screens, standalone mode, icon sizes, limited push (Safari push setup if required)

---

### 8) UI/UX Guidelines (Apple HIG Inspired)

- Layouts: clean, generous spacing, clear hierarchy, large tap targets
- Typography: system fonts; consistent scale; high contrast
- Motion: subtle spring animations for transitions, modals, and list reorders
- Components: shadcn/ui with Tailwind tokens; dark/light themes
- Responsive: mobile-first; tablet and desktop optimizations for staff consoles
- Accessibility: WCAG 2.1 AA; keyboard nav; ARIA; focus states
- Performance budgets: TTI < 3s on 4G; LCP < 2.5s; CLS < 0.1

---

### 9) Security & Compliance

- Hash passwords with bcrypt; never log secrets
- Sessions via NextAuth JWT; rotate secrets; short-lived tokens
- RBAC enforced server-side for every endpoint
- Zod validation for all inputs; reject unknown fields
- Rate limiting on auth and sensitive endpoints
- Audit logs for admin mutations (user/role/price/inventory/PO)
- HTTPS everywhere; CSP; secure cookies; SameSite=Lax
- PII minimization; data retention policies; export/delete account

---

### 10) Testing Strategy

- Unit tests: services, utils, RBAC guards
- Integration tests: API routes with Prisma test DB (Neon branch or local)
- E2E tests: Playwright for critical flows (browse, login, add to cart, checkout, mortality log)
- Performance tests: Lighthouse CI budgets; image weight checks
- Visual tests: key pages across breakpoints

---

### 11) Observability

- Logging: structured JSON logs server-side; request IDs
- Error tracking: Sentry (client + server)
- Metrics: basic KPIs (orders, mortality, freshness, conversion)

---

### 12) Environment & Configuration

Required env variables (`.env.local`):
- DATABASE_URL
- NEXTAUTH_URL, NEXTAUTH_SECRET
- SENDGRID_API_KEY, SENDGRID_FROM
- CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, CLOUDINARY_UPLOAD_PRESET
- GOOGLE_AI_API_KEY
- PWA cache/version keys

---

### 13) Implementation Milestones & Acceptance Criteria

Milestone 1 – Foundation (Auth, Catalog, PWA shell)
- Auth + RBAC working; sign in/out; role claims present
- Products/categories list/detail SSR + responsive UI
- PWA manifest + service worker + offline shell page

Milestone 2 – Inventory Lifecycle
- Inventory CRUD, receiving via batches, locations
- Freshness score (days-in-yard) auto-computed; low-stock alerts
- Mortality logging decrements stock and records reason

Milestone 3 – Wholesale & Pricing
- Wholesale application flow (apply → review → approve/reject)
- Dual pricing visibility by role; volume price rules
- Projects for wholesale orders; quick reorder

Milestone 4 – Procurement (Ordering Manager)
- Suppliers CRUD; Purchase Orders create/send/track
- Receiving against PO with discrepancies; landed cost capture

Milestone 5 – Orders, Fulfillment, Delivery
- Cart/checkout to order; order status updates
- Fulfillment workflows (pack, pickup/ship)
- Delivery routes, driver app (manifest, navigation links, status, proof)

Milestone 6 – Plant Recognition
- Camera/upload → Gemini → product match → add to cart
- Cache responses; fallback for low-confidence; admin mapping tool

Milestone 7 – Content & Notifications
- Care guides + articles (RBAC)
- Email notifications (SendGrid) + optional web push

Each milestone “done” when: implemented, tested (unit/integration/e2e), docs updated.

---

### 14) Developer Experience

- Scripts: db migrate/seed; analyze CSVs; import inventory
- Neon branching for feature environments; Prisma migrate
- Commit checks: type-check, lint, unit tests
- CI: build, test, lint; preview deploys

---

### 15) Plant Recognition – Matching Strategy

- Step 1: Upload to Cloudinary, optimize; compute image hash
- Step 2: Check `PlantRecognitionCache` by hash; else call Gemini Vision
- Step 3: Parse response; normalize scientific/common names
- Step 4: Match against `Product` by scientificName/commonName synonyms table
- Step 5: If multiple matches, rank by stock availability and confidence; return options
- Step 6: Persist cache; associate match to product for future auto-match

---

### 16) Inventory Freshness & Mortality

- On receiving: create `InventoryBatch` + `InventoryItem` with `receivedAt`
- `freshnessScore` derived from days-in-yard and healthStatus
- Mortality: POST /api/inventory/mortality validates quantity ≤ on-hand; decrements; logs reason and timestamp; updates KPIs
- Reporting: turnover, mortality by supplier/product/location, aging inventory list

---

### 17) Accessibility & Internationalization

- WCAG 2.1 AA; semantic HTML; ARIA where appropriate; keyboard traps avoided
- Date/number formatting; currency display by role (retail/wholesale)
- Copy is plain and concise; tooltips for complex terms

---

### 18) Risks & Mitigations

- AI misidentification → show confidence, multi-suggest, human review queue
- Offline limitations on iOS → design graceful fallbacks; background sync where supported
- Dual pricing leakage → strict server checks; never send wholesale price to non-wholesale
- Image bandwidth → Cloudinary transformations, lazy loading, responsive images

---

### 19) References

- Apple Human Interface Guidelines – navigation, typography, motion
- Next.js 14 App Router docs; next-pwa docs
- Prisma + Neon DB setup; NextAuth credential provider best practices
- SendGrid transactional templates; Cloudinary transformations


