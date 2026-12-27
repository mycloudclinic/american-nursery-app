const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function analyzeCSVProducts() {
  try {
    console.log('🔍 ANALYZING ENTIRE CSV AGAINST DATABASE...\n');

    // Read and parse CSV data
    const csvData = fs.readFileSync('invoice_items_export.csv', 'utf8');
    const lines = csvData.split('\n').slice(1); // Skip header
    const csvProducts = lines
      .filter(line => line.trim())
      .map(line => {
        // Handle quoted fields properly
        const cols = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || [];
        return {
          vendor: cols[0]?.replace(/"/g, '') || '',
          sku: cols[1]?.replace(/"/g, '') || '',
          description: cols[2]?.replace(/"/g, '') || '',
          size: cols[3]?.replace(/"/g, '') || '',
          unitsOrdered: parseInt(cols[4]) || 0,
          unitsShipped: parseInt(cols[5]) || 0,
          unitsBackordered: parseInt(cols[6]) || 0,
          wholesale: parseFloat(cols[7]) || 0,
          retail: parseFloat(cols[8]) || 0,
          salePrice: parseFloat(cols[9]) || 0,
          orderDate: cols[10]?.replace(/"/g, '') || '',
          deliveryDate: cols[11]?.replace(/"/g, '') || '',
          shipDate: cols[12]?.replace(/"/g, '') || ''
        };
      });

    console.log(`📊 CSV SUMMARY:`);
    console.log(`Total CSV records: ${csvProducts.length}`);
    
    // Get unique vendors
    const vendors = [...new Set(csvProducts.map(p => p.vendor))].filter(v => v);
    console.log(`Unique vendors: ${vendors.length}`);
    vendors.forEach(vendor => {
      const count = csvProducts.filter(p => p.vendor === vendor).length;
      console.log(`  - ${vendor}: ${count} items`);
    });

    // Get current database products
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

    console.log(`\n📦 DATABASE SUMMARY:`);
    console.log(`Total DB products: ${dbProducts.length}`);

    // Create lookup sets
    const dbSkus = new Set(dbProducts.map(p => p.sku));
    const csvSkus = new Set(csvProducts.map(p => p.sku));

    // Find matches
    const matches = csvProducts.filter(p => dbSkus.has(p.sku));
    console.log(`\n✅ EXACT SKU MATCHES: ${matches.length}`);

    // Find new products in CSV
    const newInCSV = csvProducts.filter(p => !dbSkus.has(p.sku));
    console.log(`\n🆕 NEW PRODUCTS IN CSV: ${newInCSV.length}`);
    console.log('Sample new products:');
    newInCSV.slice(0, 10).forEach(p => {
      console.log(`  - ${p.sku}: ${p.description} (${p.size}) - $${p.retail}`);
    });

    // Find products only in database
    const onlyInDB = dbProducts.filter(p => !csvSkus.has(p.sku));
    console.log(`\n📦 ONLY IN DATABASE: ${onlyInDB.length}`);

    // Analyze pricing differences for matches
    console.log(`\n💰 PRICING ANALYSIS FOR MATCHES:`);
    let pricingDifferences = [];
    
    matches.forEach(csvProduct => {
      const dbProduct = dbProducts.find(p => p.sku === csvProduct.sku);
      if (dbProduct) {
        const dbRetail = parseFloat(dbProduct.price.toString());
        const dbWholesale = dbProduct.wholesalePrice ? parseFloat(dbProduct.wholesalePrice.toString()) : 0;
        
        const retailDiff = Math.abs(dbRetail - csvProduct.retail);
        const wholesaleDiff = Math.abs(dbWholesale - csvProduct.wholesale);
        
        if (retailDiff > 0.01 || wholesaleDiff > 0.01) {
          pricingDifferences.push({
            sku: csvProduct.sku,
            description: csvProduct.description,
            dbRetail,
            csvRetail: csvProduct.retail,
            dbWholesale,
            csvWholesale: csvProduct.wholesale,
            retailDiff,
            wholesaleDiff
          });
        }
      }
    });

    console.log(`Products with pricing differences: ${pricingDifferences.length}`);
    if (pricingDifferences.length > 0) {
      console.log('Sample pricing differences:');
      pricingDifferences.slice(0, 5).forEach(p => {
        console.log(`  - ${p.sku}: DB($${p.dbRetail}/$${p.dbWholesale}) vs CSV($${p.csvRetail}/$${p.csvWholesale})`);
      });
    }

    // Analyze plant types from descriptions
    console.log(`\n🌱 PLANT TYPE ANALYSIS:`);
    const plantTypeKeywords = {
      'TREE': ['acer', 'quercus', 'betula', 'fagus', 'tilia', 'malus', 'prunus', 'picea', 'abies', 'pinus'],
      'SHRUB': ['buxus', 'viburnum', 'spiraea', 'hydrangea', 'rhododendron', 'azalea'],
      'PERENNIAL': ['hosta', 'heuchera', 'astilbe', 'echinacea', 'rudbeckia'],
      'ANNUAL': ['impatiens', 'begonia', 'petunia', 'marigold']
    };

    const plantTypeCounts = {};
    csvProducts.forEach(product => {
      const desc = product.description.toLowerCase();
      let identified = false;
      
      for (const [type, keywords] of Object.entries(plantTypeKeywords)) {
        if (keywords.some(keyword => desc.includes(keyword))) {
          plantTypeCounts[type] = (plantTypeCounts[type] || 0) + 1;
          identified = true;
          break;
        }
      }
      
      if (!identified) {
        plantTypeCounts['UNKNOWN'] = (plantTypeCounts['UNKNOWN'] || 0) + 1;
      }
    });

    Object.entries(plantTypeCounts).forEach(([type, count]) => {
      console.log(`  ${type}: ${count} items`);
    });

    console.log(`\n📋 SUMMARY RECOMMENDATIONS:`);
    console.log(`- ${matches.length} products already exist (check pricing)`);
    console.log(`- ${newInCSV.length} new products to potentially import`);
    console.log(`- ${pricingDifferences.length} products need pricing updates`);
    console.log(`- ${onlyInDB.length} database products not in current order`);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

analyzeCSVProducts();
