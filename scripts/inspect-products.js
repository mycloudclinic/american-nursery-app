const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function inspectProducts() {
  console.log('Inspecting first 10 products for descriptions...');
  
  try {
    const products = await prisma.product.findMany({
      take: 10,
      select: {
        id: true,
        name: true,
        description: true,
        careInstructions: true,
        plantingTips: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    if (products.length === 0) {
      console.log('No products found in the database.');
      return;
    }

    console.log('\n--- Product Inspection Results ---');
    products.forEach((product, index) => {
      console.log(`\n${index + 1}. Product: "${product.name}" (ID: ${product.id})`);
      console.log(`  - Description: ${product.description ? `"${product.description.substring(0, 80)}..."` : 'NULL or EMPTY'}`);
      console.log(`  - Care Instructions: ${product.careInstructions ? 'Exists' : 'NULL or EMPTY'}`);
      console.log(`  - Planting Tips: ${product.plantingTips ? 'Exists' : 'NULL or EMPTY'}`);
    });
    console.log('\n------------------------------------');

  } catch (error) {
    console.error('Error inspecting products:', error);
  } finally {
    await prisma.$disconnect();
  }
}

inspectProducts();
