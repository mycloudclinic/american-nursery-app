const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function importCSVInventory() {
  try {
    console.log('🚀 IMPORTING CSV INVENTORY QUANTITIES...\n');

    // Read and parse CSV data
    const csvData = fs.readFileSync('invoice_items_export.csv', 'utf8');
    const lines = csvData.split('\n').slice(1); // Skip header
    
    const csvProducts = lines
      .filter(line => line.trim())
      .map((line, index) => {
        const cols = line.split(',');
        return {
          rowNumber: index + 2,
          vendor: cols[0]?.replace(/"/g, '').trim() || '',
          sku: cols[1]?.replace(/"/g, '').trim() || '',
          description: cols[2]?.replace(/"/g, '').trim() || '',
          size: cols[3]?.replace(/"/g, '').trim() || '',
          unitsOrdered: parseInt(cols[4]) || 0,
          unitsShipped: parseInt(cols[5]) || 0,
          unitsBackordered: parseInt(cols[6]) || 0,
          wholesale: parseFloat(cols[7]) || 0,
          retail: parseFloat(cols[8]) || 0,
          salePrice: parseFloat(cols[9]) || 0,
          orderDate: cols[10]?.replace(/"/g, '').trim() || '',
          deliveryDate: cols[11]?.replace(/"/g, '').trim() || '',
          shipDate: cols[12]?.replace(/"/g, '').trim() || ''
        };
      });

    console.log(`📊 CSV Data: ${csvProducts.length} total records`);

    // Filter out records without SKUs or without shipped quantities
    const validRecords = csvProducts.filter(p => p.sku && p.unitsShipped > 0);
    const recordsWithoutSKU = csvProducts.filter(p => !p.sku);
    const recordsWithoutQuantity = csvProducts.filter(p => p.sku && p.unitsShipped === 0);

    console.log(`✅ Valid records (has SKU + shipped qty): ${validRecords.length}`);
    console.log(`❌ Records without SKU: ${recordsWithoutSKU.length}`);
    console.log(`⚠️ Records without shipped quantity: ${recordsWithoutQuantity.length}`);

    // Get all current products from database
    const dbProducts = await prisma.product.findMany({
      select: { 
        id: true,
        sku: true, 
        name: true, 
        price: true, 
        wholesalePrice: true,
        plantType: true
      }
    });

    console.log(`\n📦 Database products: ${dbProducts.length}`);

    // Try to match by SKU first
    let skuMatches = 0;
    let newProducts = 0;
    let inventoryCreated = 0;
    let inventoryUpdated = 0;
    let errors = [];

    console.log('\n🔄 Processing records...');

    for (const csvRecord of validRecords) {
      try {
        // Look for existing product by SKU
        let dbProduct = dbProducts.find(p => p.sku === csvRecord.sku);
        
        if (dbProduct) {
          skuMatches++;
          console.log(`✅ Found SKU match: ${csvRecord.sku} - ${dbProduct.name}`);
        } else {
          // Try to match by description (plant name)
          const descWords = csvRecord.description.toLowerCase().split(' ');
          dbProduct = dbProducts.find(p => {
            const nameWords = p.name.toLowerCase().split(' ');
            return descWords.some(word => nameWords.some(nameWord => 
              nameWord.includes(word) || word.includes(nameWord)
            )) && descWords.length > 1; // Avoid single word matches
          });
          
          if (dbProduct) {
            console.log(`🔍 Found name match: "${csvRecord.description}" -> "${dbProduct.name}"`);
          }
        }

        if (dbProduct) {
          // Check if inventory record already exists
          const existingInventory = await prisma.inventoryItem.findFirst({
            where: { productId: dbProduct.id }
          });

          if (existingInventory) {
            // Update existing inventory
            await prisma.inventoryItem.update({
              where: { id: existingInventory.id },
              data: {
                quantity: existingInventory.quantity + csvRecord.unitsShipped,
                unitCost: csvRecord.wholesale,
                totalValue: (existingInventory.quantity + csvRecord.unitsShipped) * csvRecord.wholesale,
                lastRestockedAt: new Date(),
                notes: `Updated from CSV import: +${csvRecord.unitsShipped} units from ${csvRecord.vendor}`
              }
            });
            inventoryUpdated++;
          } else {
            // Create new inventory record
            await prisma.inventoryItem.create({
              data: {
                productId: dbProduct.id,
                quantity: csvRecord.unitsShipped,
                unitCost: csvRecord.wholesale,
                totalValue: csvRecord.unitsShipped * csvRecord.wholesale,
                location: 'Receiving Area', // Default location
                zone: 'Outdoor', // Default zone
                condition: 'EXCELLENT',
                reorderLevel: Math.max(5, Math.floor(csvRecord.unitsShipped * 0.2)), // 20% of shipped quantity
                reorderQuantity: csvRecord.unitsShipped,
                lastRestockedAt: new Date(),
                notes: `Imported from CSV: ${csvRecord.unitsShipped} units from ${csvRecord.vendor}`
              }
            });
            inventoryCreated++;

            // Create inventory movement record
            await prisma.inventoryMovement.create({
              data: {
                inventoryItemId: (await prisma.inventoryItem.findFirst({
                  where: { productId: dbProduct.id },
                  select: { id: true }
                })).id,
                type: 'IN',
                quantity: csvRecord.unitsShipped,
                reason: `CSV Import - Received from ${csvRecord.vendor}`
              }
            });
          }

          // Update product pricing if CSV has different prices
          const currentRetail = parseFloat(dbProduct.price.toString());
          const currentWholesale = dbProduct.wholesalePrice ? parseFloat(dbProduct.wholesalePrice.toString()) : 0;
          
          if (Math.abs(currentRetail - csvRecord.retail) > 0.01 || 
              Math.abs(currentWholesale - csvRecord.wholesale) > 0.01) {
            await prisma.product.update({
              where: { id: dbProduct.id },
              data: {
                price: csvRecord.retail,
                wholesalePrice: csvRecord.wholesale
              }
            });
            console.log(`💰 Updated pricing for ${dbProduct.name}`);
          }
        } else {
          // No matching product found - would need to create new product
          newProducts++;
          console.log(`❓ No match found for: ${csvRecord.sku} - ${csvRecord.description}`);
        }

      } catch (error) {
        errors.push({
          record: csvRecord,
          error: error.message
        });
        console.error(`❌ Error processing ${csvRecord.sku}: ${error.message}`);
      }
    }

    console.log('\n📋 IMPORT SUMMARY:');
    console.log(`✅ SKU matches found: ${skuMatches}`);
    console.log(`📦 Inventory records created: ${inventoryCreated}`);
    console.log(`🔄 Inventory records updated: ${inventoryUpdated}`);
    console.log(`🆕 Products needing creation: ${newProducts}`);
    console.log(`❌ Errors: ${errors.length}`);

    if (errors.length > 0) {
      console.log('\nErrors encountered:');
      errors.slice(0, 5).forEach(err => {
        console.log(`  - ${err.record.sku}: ${err.error}`);
      });
    }

  } catch (error) {
    console.error('Script error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

importCSVInventory();
