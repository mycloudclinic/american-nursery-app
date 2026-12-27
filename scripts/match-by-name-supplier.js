const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function matchByNameAndSupplier() {
  try {
    console.log('🔍 MATCHING BY PRODUCT NAME AND SUPPLIER...\n');

    // Parse CSV data
    const csvData = fs.readFileSync('invoice_items_export.csv', 'utf8');
    const lines = csvData.split('\n').slice(1);
    
    const csvRecords = lines
      .filter(line => line.trim())
      .map(line => {
        const cols = line.split(',');
        return {
          vendor: cols[0]?.replace(/"/g, '').trim() || '',
          productId: cols[1]?.replace(/"/g, '').trim() || '',
          description: cols[2]?.replace(/"/g, '').trim() || '',
          size: cols[3]?.replace(/"/g, '').trim() || '',
          unitsShipped: parseInt(cols[5]) || 0
        };
      })
      .filter(record => record.unitsShipped > 0);

    // Group by product description + vendor and sum quantities
    const productGroups = csvRecords.reduce((acc, record) => {
      const key = `${record.vendor}|||${record.description}`;
      
      if (!acc[key]) {
        acc[key] = {
          vendor: record.vendor,
          description: record.description,
          totalQuantity: 0,
          skus: []
        };
      }
      
      acc[key].totalQuantity += record.unitsShipped;
      acc[key].skus.push(record.productId);
      
      return acc;
    }, {});

    const uniqueProducts = Object.values(productGroups);
    console.log(`📊 Found ${uniqueProducts.length} unique product+vendor combinations`);

    // Get existing database products with suppliers
    const dbProducts = await prisma.product.findMany({
      include: {
        supplier: {
          select: { id: true, name: true }
        }
      }
    });

    const dbSuppliers = await prisma.supplier.findMany({
      select: { id: true, name: true }
    });

    console.log(`📦 Database: ${dbProducts.length} products, ${dbSuppliers.length} suppliers\n`);

    let exactMatches = 0;
    let supplierMatches = 0;
    let nameMatches = 0;
    let noMatches = 0;
    let inventoryUpdated = 0;
    let inventoryCreated = 0;

    console.log('🔍 Processing matches...');

    for (const csvProduct of uniqueProducts) {
      let dbProduct = null;
      let matchType = '';

      // First, try to find supplier match
      const supplierMatch = dbSuppliers.find(s => 
        s.name.toLowerCase().includes(csvProduct.vendor.toLowerCase()) ||
        csvProduct.vendor.toLowerCase().includes(s.name.toLowerCase()) ||
        // Handle common variations
        (csvProduct.vendor.includes('Nursery') && s.name.includes('Nursery')) ||
        (csvProduct.vendor.includes('Nurseries') && s.name.includes('Nurseries'))
      );

      if (supplierMatch) {
        // Look for products from this supplier with similar names
        const supplierProducts = dbProducts.filter(p => p.supplierId === supplierMatch.id);
        
        // Try exact name match first
        dbProduct = supplierProducts.find(p => 
          p.name.toLowerCase() === csvProduct.description.toLowerCase()
        );

        if (dbProduct) {
          exactMatches++;
          matchType = 'Exact Name + Supplier';
        } else {
          // Try partial name matching within the supplier
          const csvWords = csvProduct.description.toLowerCase()
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(' ')
            .filter(word => word.length > 2);

          dbProduct = supplierProducts.find(p => {
            const dbWords = p.name.toLowerCase()
              .replace(/[^a-z0-9\s]/g, ' ')
              .split(' ')
              .filter(word => word.length > 2);
            
            // Require at least 2 significant word matches
            const matches = csvWords.filter(csvWord => 
              dbWords.some(dbWord => 
                dbWord.includes(csvWord) || csvWord.includes(dbWord) ||
                (csvWord.length > 4 && dbWord.length > 4 && 
                 (csvWord.substring(0, 4) === dbWord.substring(0, 4)))
              )
            );
            
            return matches.length >= 2;
          });

          if (dbProduct) {
            supplierMatches++;
            matchType = 'Partial Name + Supplier';
          }
        }
      }

      // If no supplier match, try broader name matching
      if (!dbProduct) {
        const csvWords = csvProduct.description.toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(' ')
          .filter(word => word.length > 3);

        dbProduct = dbProducts.find(p => {
          const dbWords = p.name.toLowerCase()
            .replace(/[^a-z0-9\s]/g, ' ')
            .split(' ')
            .filter(word => word.length > 3);
          
          // Require at least 3 word matches for broader search
          const matches = csvWords.filter(csvWord => 
            dbWords.some(dbWord => 
              (csvWord.length > 5 && dbWord.length > 5 && 
               csvWord.includes(dbWord)) ||
              (csvWord.length > 6 && dbWord.length > 6 && 
               dbWord.includes(csvWord))
            )
          );
          
          return matches.length >= 2 && csvWords.length > 2;
        });

        if (dbProduct) {
          nameMatches++;
          matchType = 'Name Only';
        }
      }

      if (dbProduct) {
        console.log(`✅ ${matchType}: "${csvProduct.description}" -> "${dbProduct.name}" (${csvProduct.totalQuantity} units)`);
        console.log(`   Vendor: ${csvProduct.vendor} -> ${dbProduct.supplier?.name || 'No supplier'}`);
        
        // Update or create inventory
        const existingInventory = await prisma.inventoryItem.findFirst({
          where: { productId: dbProduct.id }
        });

        if (existingInventory) {
          await prisma.inventoryItem.update({
            where: { id: existingInventory.id },
            data: {
              quantity: csvProduct.totalQuantity,
              lastRestockedAt: new Date(),
              notes: `Updated from CSV: ${csvProduct.totalQuantity} units from ${csvProduct.vendor} (SKUs: ${csvProduct.skus.join(', ')})`
            }
          });
          inventoryUpdated++;
        } else {
          await prisma.inventoryItem.create({
            data: {
              productId: dbProduct.id,
              quantity: csvProduct.totalQuantity,
              reorderLevel: Math.max(5, Math.floor(csvProduct.totalQuantity * 0.2)),
              reorderQuantity: csvProduct.totalQuantity,
              location: 'Receiving Area',
              zone: 'Outdoor',
              condition: 'EXCELLENT',
              lastRestockedAt: new Date(),
              notes: `CSV import: ${csvProduct.totalQuantity} units from ${csvProduct.vendor} (SKUs: ${csvProduct.skus.join(', ')})`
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
            quantity: csvProduct.totalQuantity,
            reason: `CSV Import - ${csvProduct.vendor} shipment`
          }
        });

      } else {
        noMatches++;
        console.log(`❓ No match: "${csvProduct.description}" from ${csvProduct.vendor} (${csvProduct.totalQuantity} units)`);
      }
    }

    console.log(`\n📋 MATCHING SUMMARY:`);
    console.log(`✅ Exact name + supplier matches: ${exactMatches}`);
    console.log(`🔍 Partial name + supplier matches: ${supplierMatches}`);
    console.log(`📝 Name-only matches: ${nameMatches}`);
    console.log(`❓ No matches found: ${noMatches}`);
    console.log(`📦 Inventory updated: ${inventoryUpdated}`);
    console.log(`🆕 Inventory created: ${inventoryCreated}`);

    // Show final inventory status
    const finalInventory = await prisma.inventoryItem.findMany({
      where: { quantity: { gt: 0 } },
      include: { 
        product: { 
          select: { name: true, sku: true },
          include: { supplier: { select: { name: true } } }
        } 
      }
    });

    const totalUnits = finalInventory.reduce((sum, item) => sum + item.quantity, 0);
    
    console.log(`\n💰 FINAL INVENTORY STATUS:`);
    console.log(`Products with stock: ${finalInventory.length}`);
    console.log(`Total units: ${totalUnits}`);

    if (finalInventory.length > 0) {
      console.log(`\nSample matched inventory:`);
      finalInventory.slice(0, 5).forEach(item => {
        console.log(`  - ${item.product.sku}: ${item.product.name} (${item.quantity} units) - ${item.product.supplier?.name || 'No supplier'}`);
      });
    }

  } catch (error) {
    console.error('Script error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

matchByNameAndSupplier();
