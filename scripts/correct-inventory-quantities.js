const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function correctInventoryQuantities() {
  try {
    console.log('🔧 CORRECTING INVENTORY QUANTITIES FROM CSV...\n');

    // Step 1: Parse CSV and group by SKU
    const csvData = fs.readFileSync('invoice_items_export.csv', 'utf8');
    const lines = csvData.split('\n').slice(1); // Skip header
    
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
      })
      .filter(record => record.sku && record.unitsShipped > 0);

    // Group by SKU and sum quantities
    const skuTotals = csvRecords.reduce((acc, record) => {
      if (!acc[record.sku]) {
        acc[record.sku] = {
          sku: record.sku,
          description: record.description,
          totalShipped: 0,
          wholesale: record.wholesale,
          retail: record.retail,
          vendors: new Set()
        };
      }
      
      acc[record.sku].totalShipped += record.unitsShipped;
      acc[record.sku].vendors.add(record.vendor);
      
      // Use latest pricing
      if (record.wholesale > 0) acc[record.sku].wholesale = record.wholesale;
      if (record.retail > 0) acc[record.sku].retail = record.retail;
      
      return acc;
    }, {});

    console.log(`📊 Processed ${Object.keys(skuTotals).length} unique SKUs from CSV`);

    // Step 2: Get current inventory items
    const inventoryItems = await prisma.inventoryItem.findMany({
      where: { isActive: true },
      include: {
        product: {
          select: {
            id: true,
            sku: true,
            name: true,
            price: true,
            wholesalePrice: true
          }
        }
      }
    });

    console.log(`📦 Found ${inventoryItems.length} inventory items in database\n`);

    // Step 3: Reset quantities based on CSV data
    let corrected = 0;
    let notInCSV = 0;
    let errors = 0;

    for (const inventoryItem of inventoryItems) {
      try {
        const productSKU = inventoryItem.product.sku;
        const csvData = skuTotals[productSKU];

        if (csvData) {
          // This product exists in CSV - set quantity to shipped amount
          const correctQuantity = csvData.totalShipped;
          const correctUnitCost = csvData.wholesale;
          const correctTotalValue = correctUnitCost * correctQuantity;

          await prisma.inventoryItem.update({
            where: { id: inventoryItem.id },
            data: {
              quantity: correctQuantity,
              unitCost: correctUnitCost,
              totalValue: correctTotalValue,
              lastRestockedAt: new Date(),
              notes: `Corrected from CSV: ${correctQuantity} units from ${Array.from(csvData.vendors).join(', ')}`
            }
          });

          console.log(`✅ ${productSKU}: ${inventoryItem.product.name} -> ${correctQuantity} units`);
          corrected++;

        } else {
          // Product not in CSV - set to 0 or low quantity
          await prisma.inventoryItem.update({
            where: { id: inventoryItem.id },
            data: {
              quantity: 0,
              totalValue: 0,
              notes: 'Not in current shipment - set to 0'
            }
          });

          console.log(`📦 ${productSKU}: ${inventoryItem.product.name} -> 0 units (not in CSV)`);
          notInCSV++;
        }

      } catch (error) {
        console.error(`❌ Error updating ${inventoryItem.product.sku}: ${error.message}`);
        errors++;
      }
    }

    console.log(`\n📋 CORRECTION SUMMARY:`);
    console.log(`✅ Quantities corrected: ${corrected}`);
    console.log(`📦 Items not in CSV (set to 0): ${notInCSV}`);
    console.log(`❌ Errors: ${errors}`);

    // Step 4: Verify final totals
    const updatedInventory = await prisma.inventoryItem.findMany({
      where: { isActive: true },
      include: {
        product: { select: { price: true } }
      }
    });

    const totalWholesaleValue = updatedInventory.reduce((sum, item) => 
      sum + (Number(item.totalValue) || 0), 0
    );

    const totalRetailValue = updatedInventory.reduce((sum, item) => 
      sum + (Number(item.product.price) * item.quantity), 0
    );

    const totalQuantity = updatedInventory.reduce((sum, item) => sum + item.quantity, 0);

    console.log(`\n💰 CORRECTED TOTALS:`);
    console.log(`Total items: ${updatedInventory.length}`);
    console.log(`Total quantity: ${totalQuantity} units`);
    console.log(`Wholesale value: $${totalWholesaleValue.toLocaleString()}`);
    console.log(`Retail value: $${totalRetailValue.toLocaleString()}`);

  } catch (error) {
    console.error('Script error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

correctInventoryQuantities();
