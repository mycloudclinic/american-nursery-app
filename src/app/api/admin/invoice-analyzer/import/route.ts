import { NextRequest, NextResponse } from 'next/server';
import { requireRoleIn } from '@/lib/auth/guard';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

// Validation schema for imported invoice items
const invoiceItemSchema = z.object({
  vendor_name: z.string().min(1),
  product_id: z.string().default(''),
  description: z.string().min(1),
  size: z.string().default(''),
  units_ordered: z.number().nullable().default(null),
  units_shipped: z.number().nullable().default(null),
  wholesale_price: z.number().nullable().default(null),
  retail_price: z.number().nullable().default(null),
  order_date: z.string().nullable().default(null),
  delivery_date: z.string().nullable().default(null),
  invoice_number: z.string().nullable().default(null),
});

const importSchema = z.object({
  items: z.array(invoiceItemSchema).min(1, 'At least one item required'),
});

/**
 * Generates a URL-safe slug from a product description.
 */
function makeSlug(desc: string): string {
  return desc
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .substring(0, 60);
}

/**
 * Determines plant type from description keywords.
 */
function guesPlantType(desc: string): string {
  const d = desc.toLowerCase();
  if (/acer|maple|oak|cherry|birch|willow|quercus|betula|prunus|malus|picea|abies|pinus|thuja|cedrus|juniper|spruce/.test(d)) return 'TREE';
  if (/buxus|boxwood|viburnum|hydrangea|azalea|spirea|rhododendron|holly|ilex/.test(d)) return 'SHRUB';
  if (/hosta|heuchera|echinacea|helleborus|lavender|rudbeckia|astilbe/.test(d)) return 'PERENNIAL';
  if (/pansy|viola|impatiens|begonia|petunia|marigold/.test(d)) return 'ANNUAL';
  if (/basil|cilantro|rosemary|thyme|herb/.test(d)) return 'HERB';
  return 'SHRUB';
}

/**
 * POST /api/admin/invoice-analyzer/import
 * Takes extracted invoice items and upserts them into the database:
 *  - Creates/finds supplier
 *  - Creates/updates product
 *  - Creates/updates inventory
 */
export async function POST(request: NextRequest) {
  try {
    const { session, error } = await requireRoleIn([
      'ADMIN', 'MANAGER', 'ORDERING_MANAGER', 'INVENTORY_MANAGER',
    ]);
    if (error) return error;

    const body = await request.json();
    const validation = importSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid input', details: validation.error.issues },
        { status: 400 },
      );
    }

    const { items } = validation.data;
    const results = { created: 0, updated: 0, skipped: 0, suppliers_created: 0, errors: [] as string[] };

    // Cache suppliers so we don't query repeatedly
    const supplierCache = new Map<string, string>();

    for (const item of items) {
      try {
        // 1. Resolve supplier
        const vendorKey = item.vendor_name.toLowerCase().trim();
        let supplierId = supplierCache.get(vendorKey);

        if (!supplierId) {
          // Try to find existing supplier by name (case-insensitive)
          const existing = await prisma.supplier.findFirst({
            where: { name: { contains: item.vendor_name, mode: 'insensitive' } },
          });

          if (existing) {
            supplierId = existing.id;
          } else {
            const created = await prisma.supplier.create({
              data: { name: item.vendor_name, supplierType: 'WHOLESALE_NURSERY', isActive: true },
            });
            supplierId = created.id;
            results.suppliers_created++;
          }
          supplierCache.set(vendorKey, supplierId);
        }

        // 2. Find or create product
        const sku = item.product_id || `IMP-${makeSlug(item.description).substring(0, 12)}-${Date.now().toString(36)}`;
        let product = item.product_id
          ? await prisma.product.findFirst({ where: { sku: item.product_id } })
          : null;

        // Also try matching by name + supplier if no SKU match
        if (!product) {
          product = await prisma.product.findFirst({
            where: {
              name: { contains: item.description.substring(0, 30), mode: 'insensitive' },
              supplierId,
            },
          });
        }

        const retailPrice = item.retail_price ?? (item.wholesale_price ? item.wholesale_price * 1.8 : 0);
        const wholesalePrice = item.wholesale_price ?? 0;

        // Find default category
        const defaultCategory = await prisma.category.findFirst({ where: { isActive: true } });
        if (!defaultCategory) {
          results.errors.push(`No categories in DB – cannot import "${item.description}"`);
          results.skipped++;
          continue;
        }

        if (product) {
          // Update pricing if new data is available
          await prisma.product.update({
            where: { id: product.id },
            data: {
              ...(item.wholesale_price != null && { wholesalePrice }),
              ...(item.retail_price != null && { retailPrice, price: retailPrice }),
              supplierId,
              sizeLabel: item.size || product.sizeLabel,
            },
          });
          results.updated++;
        } else {
          const slug = `${makeSlug(item.description)}-${Date.now().toString(36)}`;
          product = await prisma.product.create({
            data: {
              name: item.description,
              slug,
              sku,
              description: `${item.description}${item.size ? ` – ${item.size}` : ''}`,
              price: retailPrice,
              retailPrice,
              wholesalePrice,
              cost: wholesalePrice,
              sizeLabel: item.size || null,
              plantType: guesPlantType(item.description) as any,
              status: 'PUBLISHED',
              isActive: true,
              categoryId: defaultCategory.id,
              supplierId,
            },
          });
          results.created++;
        }

        // 3. Upsert inventory
        const shipped = item.units_shipped ?? item.units_ordered ?? 0;
        if (shipped > 0) {
          const existingInv = await prisma.inventoryItem.findFirst({
            where: { productId: product.id, variantId: null },
          });

          if (existingInv) {
            await prisma.inventoryItem.update({
              where: { id: existingInv.id },
              data: {
                quantity: { increment: shipped },
                unitCost: wholesalePrice || undefined,
                lastRestockedAt: new Date(),
                notes: `Invoice import: +${shipped} units (${item.invoice_number || 'no invoice #'})`,
              },
            });
          } else {
            await prisma.inventoryItem.create({
              data: {
                productId: product.id,
                quantity: shipped,
                unitCost: wholesalePrice || 0,
                totalValue: wholesalePrice * shipped,
                location: 'Receiving',
                zone: 'Outdoor',
                condition: 'EXCELLENT',
                reorderLevel: Math.max(5, Math.floor(shipped * 0.2)),
                reorderQuantity: shipped,
                lastRestockedAt: new Date(),
                supplierId,
                notes: `Invoice import (${item.invoice_number || 'no invoice #'})`,
              },
            });
          }
        }
      } catch (itemErr) {
        const msg = itemErr instanceof Error ? itemErr.message : String(itemErr);
        results.errors.push(`"${item.description}": ${msg}`);
        results.skipped++;
      }
    }

    return NextResponse.json({ success: true, ...results });
  } catch (err) {
    console.error('[Invoice Import] Error:', err);
    return NextResponse.json(
      { error: 'Import failed', details: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
