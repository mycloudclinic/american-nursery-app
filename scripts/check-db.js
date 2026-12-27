#!/usr/bin/env node

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkDatabase() {
  try {
    console.log('🔍 Checking database status...\n');
    
    // Count products
    const productCount = await prisma.product.count();
    console.log(`📊 Total products: ${productCount}`);
    
    // Count suppliers
    const supplierCount = await prisma.supplier.count();
    console.log(`📦 Total suppliers: ${supplierCount}`);
    
    // Count categories
    const categoryCount = await prisma.category.count();
    console.log(`📁 Total categories: ${categoryCount}`);
    
    // Show first 5 products
    console.log('\n🌱 Sample products:');
    const sampleProducts = await prisma.product.findMany({
      take: 5,
      include: {
        category: true,
        supplier: true
      }
    });
    
    sampleProducts.forEach(product => {
      console.log(`   - ${product.name} | ${product.sku} | $${product.retailPrice} | ${product.category.name} | ${product.supplier?.name || 'No supplier'}`);
    });
    
    // Check for any issues
    console.log('\n🔍 Checking for potential issues...');
    
    // Products without categories
    const productsWithoutCategory = await prisma.product.count({
      where: { categoryId: null }
    });
    console.log(`⚠️  Products without category: ${productsWithoutCategory}`);
    
    // Products with invalid status
    const draftProducts = await prisma.product.count({
      where: { status: 'DRAFT' }
    });
    console.log(`📝 Draft products (not visible): ${draftProducts}`);
    
    // Products that are inactive
    const inactiveProducts = await prisma.product.count({
      where: { isActive: false }
    });
    console.log(`❌ Inactive products: ${inactiveProducts}`);
    
    // Check published products
    const publishedProducts = await prisma.product.count({
      where: { 
        status: 'PUBLISHED',
        isActive: true 
      }
    });
    console.log(`✅ Published & active products: ${publishedProducts}`);
    
  } catch (error) {
    console.error('❌ Database check failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkDatabase();
