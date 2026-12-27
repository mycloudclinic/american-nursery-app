const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkInventoryState() {
  try {
    console.log('🔍 CHECKING INVENTORY DATA INTEGRITY...\n');

    // Get inventory items with their data
    const inventoryItems = await prisma.inventoryItem.findMany({
      where: { isActive: true },
      include: {
        product: {
          select: {
            name: true,
            sku: true,
            price: true,
            wholesalePrice: true
          }
        }
      },
      take: 10 // Just check first 10 to see the pattern
    });

    console.log('Sample inventory records:');
    inventoryItems.forEach(item => {
      console.log(`- ${item.product.name}`);
      console.log(`  SKU: ${item.product.sku}`);
      console.log(`  Quantity: ${item.quantity}`);
      console.log(`  Unit Cost: ${item.unitCost}`);
      console.log(`  Total Value: ${item.totalValue}`);
      console.log(`  Product Retail: ${item.product.price}`);
      console.log(`  Product Wholesale: ${item.product.wholesalePrice}`);
      
      if (item.unitCost) {
        const calculatedTotal = Number(item.unitCost) * item.quantity;
        console.log(`  Calculated (unitCost * qty): ${calculatedTotal}`);
      }
      
      const retailTotal = Number(item.product.price) * item.quantity;
      console.log(`  Calculated (retail * qty): ${retailTotal}`);
      console.log('---');
    });

    // Check for inconsistencies across all items
    const allItems = await prisma.inventoryItem.findMany({
      where: { isActive: true },
      include: {
        product: { select: { price: true, wholesalePrice: true } }
      }
    });

    let inconsistentTotalValue = 0;
    let missingUnitCost = 0;
    let missingTotalValue = 0;
    let totalWholesaleValue = 0;
    let totalRetailValue = 0;

    allItems.forEach(item => {
      if (!item.unitCost) missingUnitCost++;
      if (!item.totalValue) missingTotalValue++;
      
      // Calculate totals for comparison
      if (item.unitCost) {
        totalWholesaleValue += Number(item.unitCost) * item.quantity;
      }
      totalRetailValue += Number(item.product.price) * item.quantity;
      
      if (item.unitCost && item.totalValue) {
        const expectedTotal = Number(item.unitCost) * item.quantity;
        const actualTotal = Number(item.totalValue);
        if (Math.abs(expectedTotal - actualTotal) > 0.01) {
          inconsistentTotalValue++;
        }
      }
    });

    console.log(`\nDATA INTEGRITY ISSUES:`);
    console.log(`Total inventory items: ${allItems.length}`);
    console.log(`Missing unit cost: ${missingUnitCost}`);
    console.log(`Missing total value: ${missingTotalValue}`);
    console.log(`Inconsistent total value: ${inconsistentTotalValue}`);
    
    console.log(`\nVALUE CALCULATIONS:`);
    console.log(`Total Wholesale Value: $${totalWholesaleValue.toLocaleString()}`);
    console.log(`Total Retail Value: $${totalRetailValue.toLocaleString()}`);
    console.log(`Stored Total Value: $${allItems.reduce((sum, item) => sum + (Number(item.totalValue) || 0), 0).toLocaleString()}`);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkInventoryState();
