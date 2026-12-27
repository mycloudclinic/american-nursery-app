const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function fixInventoryImport() {
  try {
    console.log('🔧 FIXING INVENTORY IMPORT...\n');

    // Step 1: Clear existing inventory to start fresh
    console.log('1️⃣ Clearing existing inventory...');
    await prisma.inventoryMovement.deleteMany({});
    await prisma.inventoryItem.deleteMany({});
    console.log('✅ Cleared existing inventory records\n');

    // Step 2: Parse and group CSV data by SKU
    console.log('2️⃣ Processing CSV data...');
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
      })
      .filter(record => record.sku && record.unitsShipped > 0); // Only records with SKU and shipped quantity

    console.log(`Found ${csvRecords.length} valid CSV records with SKU and shipped quantity`);

    // Step 3: Group by SKU and combine quantities
    const groupedBySKU = csvRecords.reduce((acc, record) => {
      if (!acc[record.sku]) {
        acc[record.sku] = {
          sku: record.sku,
          description: record.description,
          size: record.size,
          vendor: record.vendor,
          totalShipped: 0,
          wholesale: record.wholesale,
          retail: record.retail,
          salePrice: record.salePrice,
          shipments: []
        };
      }
      
      acc[record.sku].totalShipped += record.unitsShipped;
      acc[record.sku].shipments.push({
        vendor: record.vendor,
        quantity: record.unitsShipped,
        date: record.deliveryDate || record.shipDate
      });
      
      // Use the most recent pricing
      if (record.wholesale > 0) acc[record.sku].wholesale = record.wholesale;
      if (record.retail > 0) acc[record.sku].retail = record.retail;
      
      return acc;
    }, {});

    const uniqueProducts = Object.values(groupedBySKU);
    console.log(`Grouped into ${uniqueProducts.length} unique SKUs`);

    // Step 4: Get existing database products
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

    console.log(`\n3️⃣ Found ${dbProducts.length} products in database`);

    // Step 5: Process each unique SKU
    let created = 0;
    let matched = 0;
    let skipped = 0;

    for (const csvProduct of uniqueProducts) {
      try {
        // Look for existing product by SKU first
        let dbProduct = dbProducts.find(p => p.sku === csvProduct.sku);
        
        if (!dbProduct) {
          // Try to match by description if no SKU match
          const descWords = csvProduct.description.toLowerCase().split(' ');
          dbProduct = dbProducts.find(p => {
            const nameWords = p.name.toLowerCase().split(' ');
            // More strict matching - require at least 2 word matches
            const matches = descWords.filter(word => 
              nameWords.some(nameWord => nameWord.includes(word) || word.includes(nameWord))
            );
            return matches.length >= 2 && descWords.length > 2;
          });
        }

        if (dbProduct) {
          matched++;
          console.log(`✅ Match: ${csvProduct.sku} -> ${dbProduct.name} (${csvProduct.totalShipped} units)`);
          
          // Create inventory record with combined quantity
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
              notes: `CSV Import: ${csvProduct.shipments.length} shipments from ${csvProduct.vendor}`
            }
          });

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
              reason: `CSV Import - Combined ${csvProduct.shipments.length} shipments`
            }
          });

          // Update product pricing if different
          if (Math.abs(Number(dbProduct.price) - csvProduct.retail) > 0.01 ||
              Math.abs(Number(dbProduct.wholesalePrice || 0) - csvProduct.wholesale) > 0.01) {
            await prisma.product.update({
              where: { id: dbProduct.id },
              data: {
                price: csvProduct.retail,
                wholesalePrice: csvProduct.wholesale
              }
            });
          }

        } else {
          skipped++;
          console.log(`❓ No match: ${csvProduct.sku} - ${csvProduct.description} (${csvProduct.totalShipped} units)`);
        }

      } catch (error) {
        console.error(`❌ Error processing ${csvProduct.sku}: ${error.message}`);
      }
    }

    console.log(`\n📋 FINAL RESULTS:`);
    console.log(`✅ Products matched and inventory created: ${matched}`);
    console.log(`❓ Products skipped (no match): ${skipped}`);
    console.log(`📦 New inventory records created: ${matched}`);

    // Verify final state
    const finalInventory = await prisma.inventoryItem.findMany({
      include: {
        product: { select: { name: true, price: true } }
      }
    });

    const finalTotalValue = finalInventory.reduce((sum, item) => 
      sum + (Number(item.totalValue) || 0), 0
    );

    const finalRetailValue = finalInventory.reduce((sum, item) => 
      sum + (Number(item.product.price) * item.quantity), 0
    );

    console.log(`\n💰 CORRECTED VALUES:`);
    console.log(`Total items: ${finalInventory.length}`);
    console.log(`Wholesale value: $${finalTotalValue.toLocaleString()}`);
    console.log(`Retail value: $${finalRetailValue.toLocaleString()}`);

  } catch (error) {
    console.error('Script error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixInventoryImport();
