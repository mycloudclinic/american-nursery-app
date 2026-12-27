#!/usr/bin/env node

/**
 * Clean Database and Re-import Legacy Data Script
 * 
 * This script:
 * 1. Removes all existing products and suppliers (except admin users)
 * 2. Fixes slug generation to include supplier info for uniqueness
 * 3. Re-imports ALL 509 products from the legacy database
 */

// Load environment variables
require('dotenv').config();

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');

const prisma = new PrismaClient();

async function cleanDatabase() {
  console.log('🧹 Cleaning existing database...');
  
  try {
    // Delete in correct order to avoid foreign key constraints
    console.log('   - Deleting inventory movements...');
    await prisma.inventoryMovement.deleteMany();
    
    console.log('   - Deleting mortality logs...');
    await prisma.mortalityLog.deleteMany();
    
    console.log('   - Deleting plant lifecycles...');
    await prisma.plantLifecycle.deleteMany();
    
    console.log('   - Deleting inventory items...');
    await prisma.inventoryItem.deleteMany();
    
    console.log('   - Deleting cart items...');
    await prisma.cartItem.deleteMany();
    
    console.log('   - Deleting wishlist items...');
    await prisma.wishlistItem.deleteMany();
    
    console.log('   - Deleting order items...');
    await prisma.orderItem.deleteMany();
    
    console.log('   - Deleting product images...');
    await prisma.productImage.deleteMany();
    
    console.log('   - Deleting product tags...');
    await prisma.productTag.deleteMany();
    
    console.log('   - Deleting product relations...');
    await prisma.productRelation.deleteMany();
    
    console.log('   - Deleting product variants...');
    await prisma.productVariant.deleteMany();
    
    console.log('   - Deleting plant identifications...');
    await prisma.plantIdentification.deleteMany();
    
    console.log('   - Deleting plant species mappings...');
    await prisma.plantSpeciesMapping.deleteMany();
    
    console.log('   - Deleting purchase order items...');
    await prisma.purchaseOrderItem.deleteMany();
    
    console.log('   - Deleting purchase orders...');
    await prisma.purchaseOrder.deleteMany();
    
    console.log('   - Deleting reviews...');
    await prisma.review.deleteMany();
    
    console.log('   - Deleting products...');
    const deletedProducts = await prisma.product.deleteMany();
    
    console.log('   - Deleting suppliers...');
    const deletedSuppliers = await prisma.supplier.deleteMany();
    
    console.log('   - Deleting categories...');
    const deletedCategories = await prisma.category.deleteMany();
    
    console.log(`✅ Cleanup complete:`);
    console.log(`   - Products deleted: ${deletedProducts.count}`);
    console.log(`   - Suppliers deleted: ${deletedSuppliers.count}`);
    console.log(`   - Categories deleted: ${deletedCategories.count}`);
    
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
    throw error;
  }
}

async function main() {
  try {
    console.log('🚀 Starting Database Clean and Re-import...\n');
    
    // Clean the database first
    await cleanDatabase();
    
    console.log('\n🔄 Now running the import script...\n');
    
    // Import the legacy data script
    delete require.cache[require.resolve('./import-legacy-db.js')];
    require('./import-legacy-db.js');
    
  } catch (error) {
    console.error('❌ Clean and re-import failed:', error);
    process.exit(1);
  }
}

// Only run cleanup, don't run import automatically
if (require.main === module) {
  main().catch(console.error);
}

module.exports = { cleanDatabase };
