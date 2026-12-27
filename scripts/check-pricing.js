#!/usr/bin/env node

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkPricing() {
  try {
    console.log('🔍 Checking product pricing...\n');
    
    const products = await prisma.product.findMany({
      take: 5,
      select: {
        name: true,
        sku: true,
        price: true,
        retailPrice: true,
        wholesalePrice: true,
        supplier: {
          select: {
            name: true
          }
        }
      }
    });
    
    console.log('📊 Raw database data:');
    products.forEach(product => {
      console.log(`${product.name}:`);
      console.log(`   SKU: ${product.sku}`);
      console.log(`   Price (legacy): ${product.price}`);
      console.log(`   Retail Price: ${product.retailPrice}`);
      console.log(`   Wholesale Price: ${product.wholesalePrice}`);
      console.log(`   Supplier: ${product.supplier?.name || 'None'}`);
      console.log('');
    });
    
  } catch (error) {
    console.error('❌ Check failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkPricing();
