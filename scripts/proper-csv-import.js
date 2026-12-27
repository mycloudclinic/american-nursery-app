const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function generateSKU(vendor, description, size) {
  // Create SKU from vendor and product info
  const vendorCode = vendor.replace(/[^A-Z]/g, '').substring(0, 3) || 'GEN';
  const productCode = description
    .replace(/[^A-Za-z0-9\s]/g, '')
    .split(' ')
    .map(word => word.substring(0, 2).toUpperCase())
    .join('')
    .substring(0, 6);
  const sizeCode = size.replace(/[^A-Za-z0-9]/g, '').substring(0, 3);
  
  return `${vendorCode}-${productCode}${sizeCode}`.substring(0, 20);
}

function determinePlantType(description) {
  const desc = description.toLowerCase();
  
  if (desc.includes('acer') || desc.includes('maple') || desc.includes('oak') || 
      desc.includes('cherry') || desc.includes('birch') || desc.includes('willow')) {
    return 'TREE';
  }
  if (desc.includes('buxus') || desc.includes('boxwood') || desc.includes('viburnum') || 
      desc.includes('hydrangea') || desc.includes('azalea') || desc.includes('spirea')) {
    return 'SHRUB';
  }
  if (desc.includes('hosta') || desc.includes('heuchera') || desc.includes('echinacea') || 
      desc.includes('helleborus') || desc.includes('lavender')) {
    return 'PERENNIAL';
  }
  if (desc.includes('pansy') || desc.includes('viola') || desc.includes('annual')) {
    return 'ANNUAL';
  }
  if (desc.includes('herbs') || desc.includes('basil') || desc.includes('cilantro')) {
    return 'HERB';
  }
  if (desc.includes('vegetable') || desc.includes('tomato') || desc.includes('pepper')) {
    return 'VEGETABLE';
  }
  
  return 'SHRUB'; // Default fallback
}

async function properCSVImport() {
  try {
    console.log('🚀 PROPER CSV IMPORT WITH SKU MATCHING...\n');

    // Step 1: Parse CSV and group by SKU
    const csvData = fs.readFileSync('invoice_items_export.csv', 'utf8');
    const lines = csvData.split('\n').slice(1);
    
    const csvRecords = lines
      .filter(line => line.trim())
      .map(line => {
        const cols = line.split(',');
        return {
          vendor: cols[0]?.replace(/"/g, '').trim() || '',
          sku: cols[1]?.replace(/"/g, '').trim() || '',
          description: cols[2]?.replace(/"/g, '').trim() || '',
          size: cols[3]?.replace(/"/g, '').trim() || '',
          unitsShipped: parseInt(cols[5]) || 0,
          wholesale: parseFloat(cols[7]) || 0,
          retail: parseFloat(cols[8]) || 0
        };
      });

    // Separate records with and without SKUs
    const withSKU = csvRecords.filter(r => r.sku && r.unitsShipped > 0);
    const withoutSKU = csvRecords.filter(r => !r.sku && r.unitsShipped > 0);

    console.log(`📊 CSV Analysis:`);
    console.log(`  Records with SKU: ${withSKU.length}`);
    console.log(`  Records without SKU: ${withoutSKU.length}`);

    // Group records with SKUs by SKU (combine duplicates)
    const skuGroups = withSKU.reduce((acc, record) => {
      if (!acc[record.sku]) {
        acc[record.sku] = {
          sku: record.sku,
          description: record.description,
          size: record.size,
          vendor: record.vendor,
          totalShipped: 0,
          wholesale: record.wholesale,
          retail: record.retail,
          shipmentCount: 0
        };
      }
      
      acc[record.sku].totalShipped += record.unitsShipped;
      acc[record.sku].shipmentCount++;
      
      // Use latest pricing
      if (record.wholesale > 0) acc[record.sku].wholesale = record.wholesale;
      if (record.retail > 0) acc[record.sku].retail = record.retail;
      
      return acc;
    }, {});

    const uniqueWithSKU = Object.values(skuGroups);
    console.log(`  Unique SKUs after grouping: ${uniqueWithSKU.length}\n`);

    // Get current database products and suppliers
    const dbProducts = await prisma.product.findMany({
      select: { id: true, sku: true, name: true }
    });

    const dbSuppliers = await prisma.supplier.findMany({
      select: { id: true, name: true }
    });

    console.log(`📦 Database: ${dbProducts.length} products, ${dbSuppliers.length} suppliers\n`);

    let exactMatches = 0;
    let newProducts = 0;
    let inventoryCreated = 0;

    // Process records WITH SKUs - try exact SKU matching first
    console.log('🔍 Processing records WITH SKUs...');
    for (const csvProduct of uniqueWithSKU) {
      const dbProduct = dbProducts.find(p => p.sku === csvProduct.sku);
      
      if (dbProduct) {
        exactMatches++;
        console.log(`✅ SKU Match: ${csvProduct.sku} -> ${dbProduct.name} (${csvProduct.totalShipped} units)`);
        
        // Update or create inventory
        const existingInventory = await prisma.inventoryItem.findFirst({
          where: { productId: dbProduct.id }
        });

        if (existingInventory) {
          await prisma.inventoryItem.update({
            where: { id: existingInventory.id },
            data: {
              quantity: csvProduct.totalShipped,
              unitCost: csvProduct.wholesale,
              totalValue: csvProduct.wholesale * csvProduct.totalShipped,
              lastRestockedAt: new Date(),
              notes: `CSV Import: ${csvProduct.shipmentCount} shipments, ${csvProduct.totalShipped} total units`
            }
          });
        } else {
          await prisma.inventoryItem.create({
            data: {
              productId: dbProduct.id,
              quantity: csvProduct.totalShipped,
              unitCost: csvProduct.wholesale,
              totalValue: csvProduct.wholesale * csvProduct.totalShipped,
              location: 'Receiving Area',
              zone: 'Outdoor',
              condition: 'EXCELLENT',
              reorderLevel: Math.max(5, Math.floor(csvProduct.totalShipped * 0.2)),
              reorderQuantity: csvProduct.totalShipped,
              lastRestockedAt: new Date(),
              notes: `CSV Import: ${csvProduct.shipmentCount} shipments, ${csvProduct.totalShipped} total units`
            }
          });
          inventoryCreated++;
        }
      } else {
        console.log(`❓ No SKU match for: ${csvProduct.sku} - will create new product`);
      }
    }

    // Process records WITHOUT SKUs - create new products
    console.log(`\n🆕 Processing ${withoutSKU.length} records WITHOUT SKUs...`);
    for (const record of withoutSKU) {
      try {
        // Generate new SKU
        const newSKU = generateSKU(record.vendor, record.description, record.size);
        
        // Check if this SKU already exists
        const existingSKU = await prisma.product.findUnique({
          where: { sku: newSKU }
        });

        if (existingSKU) {
          console.log(`⚠️ Generated SKU ${newSKU} already exists, skipping ${record.description}`);
          continue;
        }

        // Find or create supplier
        let supplier = dbSuppliers.find(s => 
          s.name.toLowerCase().includes(record.vendor.toLowerCase()) ||
          record.vendor.toLowerCase().includes(s.name.toLowerCase())
        );

        if (!supplier) {
          supplier = await prisma.supplier.create({
            data: {
              name: record.vendor,
              supplierType: 'WHOLESALE_NURSERY',
              isActive: true
            }
          });
          dbSuppliers.push(supplier);
          console.log(`➕ Created new supplier: ${supplier.name}`);
        }

        // Create new product
        const plantType = determinePlantType(record.description);
        const slug = record.description.toLowerCase()
          .replace(/[^a-z0-9\s]/g, '')
          .replace(/\s+/g, '-')
          .substring(0, 50);

        const newProduct = await prisma.product.create({
          data: {
            name: record.description,
            slug: `${slug}-${Date.now()}`, // Add timestamp to ensure uniqueness
            sku: newSKU,
            description: `${record.description} - ${record.size}`,
            price: record.retail,
            wholesalePrice: record.wholesale,
            cost: record.wholesale,
            plantType: plantType,
            status: 'PUBLISHED',
            isActive: true,
            supplierId: supplier.id
          }
        });

        // Create inventory for new product
        await prisma.inventoryItem.create({
          data: {
            productId: newProduct.id,
            quantity: record.unitsShipped,
            unitCost: record.wholesale,
            totalValue: record.wholesale * record.unitsShipped,
            location: 'Receiving Area',
            zone: 'Outdoor',
            condition: 'EXCELLENT',
            reorderLevel: Math.max(5, Math.floor(record.unitsShipped * 0.2)),
            reorderQuantity: record.unitsShipped,
            lastRestockedAt: new Date(),
            notes: `CSV Import: New product from ${record.vendor}`
          }
        });

        console.log(`✅ Created: ${newSKU} - ${record.description} (${record.unitsShipped} units)`);
        newProducts++;
        inventoryCreated++;

      } catch (error) {
        console.error(`❌ Error creating product for ${record.description}: ${error.message}`);
      }
    }

    console.log(`\n📋 IMPORT SUMMARY:`);
    console.log(`✅ Exact SKU matches: ${exactMatches}`);
    console.log(`🆕 New products created: ${newProducts}`);
    console.log(`📦 Inventory records created/updated: ${inventoryCreated}`);

    // Final verification
    const finalInventory = await prisma.inventoryItem.findMany({
      where: { quantity: { gt: 0 } },
      include: { product: { select: { name: true } } }
    });

    const totalQuantity = finalInventory.reduce((sum, item) => sum + item.quantity, 0);
    const totalValue = finalInventory.reduce((sum, item) => sum + Number(item.totalValue || 0), 0);

    console.log(`\n💰 FINAL TOTALS:`);
    console.log(`Items with stock: ${finalInventory.length}`);
    console.log(`Total quantity: ${totalQuantity} units`);
    console.log(`Total value: $${totalValue.toLocaleString()}`);

  } catch (error) {
    console.error('Script error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

properCSVImport();
