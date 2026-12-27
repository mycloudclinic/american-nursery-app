const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function setInventoryQuantities() {
  try {
    console.log('📦 SETTING INVENTORY QUANTITIES FROM CSV...\n');

    // Parse CSV data
    const csvData = fs.readFileSync('invoice_items_export.csv', 'utf8');
    const lines = csvData.split('\n').slice(1);
    
    const csvRecords = lines
      .filter(line => line.trim())
      .map(line => {
        const cols = line.split(',');
        return {
          productId: cols[1]?.replace(/"/g, '').trim() || '', // This is the SKU
          unitsShipped: parseInt(cols[5]) || 0
        };
      })
      .filter(record => record.productId && record.unitsShipped > 0);

    // Group by product_id (SKU) and sum quantities
    const skuTotals = csvRecords.reduce((acc, record) => {
      if (!acc[record.productId]) {
        acc[record.productId] = 0;
      }
      acc[record.productId] += record.unitsShipped;
      return acc;
    }, {});

    console.log(`📊 Found ${Object.keys(skuTotals).length} unique SKUs with quantities`);

    // Get existing products
    const dbProducts = await prisma.product.findMany({
      select: { id: true, sku: true, name: true }
    });

    console.log(`📦 Database has ${dbProducts.length} products\n`);

    let matched = 0;
    let notFound = 0;
    let inventoryUpdated = 0;
    let inventoryCreated = 0;

    // Process each SKU from CSV
    for (const [csvSKU, totalQuantity] of Object.entries(skuTotals)) {
      const dbProduct = dbProducts.find(p => p.sku === csvSKU);
      
      if (dbProduct) {
        matched++;
        console.log(`✅ ${csvSKU}: ${dbProduct.name} -> ${totalQuantity} units`);
        
        // Check if inventory exists
        const existingInventory = await prisma.inventoryItem.findFirst({
          where: { productId: dbProduct.id }
        });

        if (existingInventory) {
          // Update existing inventory quantity
          await prisma.inventoryItem.update({
            where: { id: existingInventory.id },
            data: {
              quantity: totalQuantity,
              lastRestockedAt: new Date(),
              notes: `CSV quantity update: ${totalQuantity} units`
            }
          });
          inventoryUpdated++;
        } else {
          // Create new inventory record
          await prisma.inventoryItem.create({
            data: {
              productId: dbProduct.id,
              quantity: totalQuantity,
              reorderLevel: Math.max(5, Math.floor(totalQuantity * 0.2)),
              reorderQuantity: totalQuantity,
              location: 'Receiving Area',
              zone: 'Outdoor',
              condition: 'EXCELLENT',
              lastRestockedAt: new Date(),
              notes: `CSV import: ${totalQuantity} units`
            }
          });
          inventoryCreated++;
        }
      } else {
        notFound++;
        console.log(`❓ SKU not found: ${csvSKU} (${totalQuantity} units)`);
      }
    }

    console.log(`\n📋 SUMMARY:`);
    console.log(`✅ SKU matches found: ${matched}`);
    console.log(`📦 Inventory updated: ${inventoryUpdated}`);
    console.log(`🆕 Inventory created: ${inventoryCreated}`);
    console.log(`❓ SKUs not found in database: ${notFound}`);

    // Show final inventory totals
    const totalInventory = await prisma.inventoryItem.findMany({
      where: { quantity: { gt: 0 } }
    });

    const totalUnits = totalInventory.reduce((sum, item) => sum + item.quantity, 0);
    console.log(`\n💰 FINAL RESULT:`);
    console.log(`Products with stock: ${totalInventory.length}`);
    console.log(`Total units in inventory: ${totalUnits}`);

  } catch (error) {
    console.error('Script error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

setInventoryQuantities();
