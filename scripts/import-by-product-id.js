const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function generateSKU(vendor, description, size) {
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
      desc.includes('cherry') || desc.includes('birch') || desc.includes('willow') ||
      desc.includes('quercus') || desc.includes('prunus') || desc.includes('betula')) {
    return 'TREE';
  }
  if (desc.includes('buxus') || desc.includes('boxwood') || desc.includes('viburnum') || 
      desc.includes('hydrangea') || desc.includes('azalea') || desc.includes('spirea') ||
      desc.includes('rhododendron') || desc.includes('forsythia')) {
    return 'SHRUB';
  }
  if (desc.includes('hosta') || desc.includes('heuchera') || desc.includes('echinacea') || 
      desc.includes('helleborus') || desc.includes('lavender') || desc.includes('nepeta')) {
    return 'PERENNIAL';
  }
  if (desc.includes('pansy') || desc.includes('viola') || desc.includes('annual')) {
    return 'ANNUAL';
  }
  if (desc.includes('herbs') || desc.includes('basil') || desc.includes('cilantro') ||
      desc.includes('rosemary')) {
    return 'HERB';
  }
  if (desc.includes('vegetable') || desc.includes('tomato') || desc.includes('pepper') ||
      desc.includes('cabbage') || desc.includes('broccoli')) {
    return 'VEGETABLE';
  }
  
  return 'SHRUB'; // Default fallback
}

async function importByProductId() {
  try {
    console.log('🚀 IMPORTING BY PRODUCT_ID (SKU)...\n');

    // Parse CSV data
    const csvData = fs.readFileSync('invoice_items_export.csv', 'utf8');
    const lines = csvData.split('\n').slice(1);
    
    const csvRecords = lines
      .filter(line => line.trim())
      .map(line => {
        const cols = line.split(',');
        return {
          vendor: cols[0]?.replace(/"/g, '').trim() || '',
          productId: cols[1]?.replace(/"/g, '').trim() || '', // This is the SKU
          description: cols[2]?.replace(/"/g, '').trim() || '',
          size: cols[3]?.replace(/"/g, '').trim() || '',
          unitsShipped: parseInt(cols[5]) || 0,
          wholesale: parseFloat(cols[7]) || 0,
          retail: parseFloat(cols[8]) || 0
        };
      })
      .filter(record => record.unitsShipped > 0); // Only records with shipped quantity

    console.log(`📊 Found ${csvRecords.length} records with shipped quantities`);

    // Group by product_id (SKU) and combine quantities
    const skuGroups = csvRecords.reduce((acc, record) => {
      const sku = record.productId || generateSKU(record.vendor, record.description, record.size);
      
      if (!acc[sku]) {
        acc[sku] = {
          sku: sku,
          originalProductId: record.productId,
          description: record.description,
          size: record.size,
          vendor: record.vendor,
          totalShipped: 0,
          wholesale: record.wholesale,
          retail: record.retail,
          shipmentCount: 0,
          hasOriginalSKU: !!record.productId
        };
      }
      
      acc[sku].totalShipped += record.unitsShipped;
      acc[sku].shipmentCount++;
      
      // Use latest pricing
      if (record.wholesale > 0) acc[sku].wholesale = record.wholesale;
      if (record.retail > 0) acc[sku].retail = record.retail;
      
      return acc;
    }, {});

    const uniqueProducts = Object.values(skuGroups);
    console.log(`📦 Grouped into ${uniqueProducts.length} unique products`);
    console.log(`  - With original SKU: ${uniqueProducts.filter(p => p.hasOriginalSKU).length}`);
    console.log(`  - Generated SKU: ${uniqueProducts.filter(p => !p.hasOriginalSKU).length}\n`);

    // Get existing database products
    const dbProducts = await prisma.product.findMany({
      select: { id: true, sku: true, name: true }
    });

    const dbSuppliers = await prisma.supplier.findMany({
      select: { id: true, name: true }
    });

    let exactMatches = 0;
    let newProducts = 0;
    let inventoryCreated = 0;

    console.log('🔍 Processing products...');

    for (const csvProduct of uniqueProducts) {
      try {
        // Try exact SKU match first
        let dbProduct = dbProducts.find(p => p.sku === csvProduct.sku);
        
        if (dbProduct) {
          exactMatches++;
          console.log(`✅ SKU Match: ${csvProduct.sku} -> ${dbProduct.name} (${csvProduct.totalShipped} units)`);
        } else {
          // No match - create new product
          console.log(`🆕 Creating new: ${csvProduct.sku} - ${csvProduct.description} (${csvProduct.totalShipped} units)`);
          
          // Find or create supplier
          let supplier = dbSuppliers.find(s => 
            s.name.toLowerCase().includes(csvProduct.vendor.toLowerCase()) ||
            csvProduct.vendor.toLowerCase().includes(s.name.toLowerCase())
          );

          if (!supplier) {
            supplier = await prisma.supplier.create({
              data: {
                name: csvProduct.vendor,
                supplierType: 'WHOLESALE_NURSERY',
                isActive: true
              }
            });
            dbSuppliers.push(supplier);
          }

          // Create new product
          const plantType = determinePlantType(csvProduct.description);
          const slug = csvProduct.description.toLowerCase()
            .replace(/[^a-z0-9\s]/g, '')
            .replace(/\s+/g, '-')
            .substring(0, 50);

          dbProduct = await prisma.product.create({
            data: {
              name: csvProduct.description,
              slug: `${slug}-${csvProduct.sku.toLowerCase().replace(/'/g, '')}`,
              sku: csvProduct.sku,
              description: `${csvProduct.description} - ${csvProduct.size}`,
              price: csvProduct.retail,
              wholesalePrice: csvProduct.wholesale,
              cost: csvProduct.wholesale,
              plantType: plantType,
              status: 'PUBLISHED',
              isActive: true,
              supplierId: supplier.id
            }
          });

          newProducts++;
        }

        // Create or update inventory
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
              notes: `CSV Import: ${csvProduct.shipmentCount} shipments, ${csvProduct.totalShipped} total units from ${csvProduct.vendor}`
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
              notes: `CSV Import: ${csvProduct.shipmentCount} shipments from ${csvProduct.vendor}`
            }
          });
          inventoryCreated++;
        }

        // Create movement record
        const inventoryItem = await prisma.inventoryItem.findFirst({
          where: { productId: dbProduct.id },
          select: { id: true }
        });

        await prisma.inventoryMovement.create({
          data: {
            inventoryItemId: inventoryItem.id,
            type: 'IN',
            quantity: csvProduct.totalShipped,
            reason: `CSV Import - ${csvProduct.shipmentCount} combined shipments`
          }
        });

      } catch (error) {
        console.error(`❌ Error processing ${csvProduct.sku}: ${error.message}`);
      }
    }

    console.log(`\n📋 IMPORT SUMMARY:`);
    console.log(`✅ Exact SKU matches: ${exactMatches}`);
    console.log(`🆕 New products created: ${newProducts}`);
    console.log(`📦 Inventory records created: ${inventoryCreated}`);

    // Final verification
    const finalInventory = await prisma.inventoryItem.findMany({
      where: { quantity: { gt: 0 } },
      include: { product: { select: { name: true, sku: true } } }
    });

    const totalQuantity = finalInventory.reduce((sum, item) => sum + item.quantity, 0);
    const totalWholesaleValue = finalInventory.reduce((sum, item) => sum + Number(item.totalValue || 0), 0);

    console.log(`\n💰 FINAL TOTALS:`);
    console.log(`Products with inventory: ${finalInventory.length}`);
    console.log(`Total quantity: ${totalQuantity} units`);
    console.log(`Total wholesale value: $${totalWholesaleValue.toLocaleString()}`);

    console.log(`\nSample inventory created:`);
    finalInventory.slice(0, 5).forEach(item => {
      console.log(`  - ${item.product.sku}: ${item.product.name} (${item.quantity} units)`);
    });

  } catch (error) {
    console.error('Script error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

importByProductId();
