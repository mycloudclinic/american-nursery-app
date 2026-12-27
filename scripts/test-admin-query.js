#!/usr/bin/env node

require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function testAdminQuery() {
  try {
    console.log('🔍 Testing admin products query...\n');
    
    // First, just count products
    const total = await prisma.product.count();
    console.log(`📊 Total products in database: ${total}`);
    
    // Try the admin query structure
    const products = await prisma.product.findMany({
      include: {
        category: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
        supplier: {
          select: {
            id: true,
            name: true,
            supplierType: true
          }
        },
        images: {
          select: {
            url: true,
            alt: true,
            isPrimary: true
          }
        },
        tags: {
          select: {
            tag: true,
          },
        },
        inventory: {
          select: {
            quantity: true,
            reservedQuantity: true,
            location: true,
          },
        },
      },
      take: 3
    });
    
    console.log(`✅ Successfully queried ${products.length} products`);
    
    products.forEach(product => {
      console.log(`\n📦 ${product.name}`);
      console.log(`   SKU: ${product.sku}`);
      console.log(`   Category: ${product.category?.name || 'None'}`);
      console.log(`   Supplier: ${product.supplier?.name || 'None'}`);
      console.log(`   Retail: $${product.retailPrice}`);
      console.log(`   Wholesale: $${product.wholesalePrice}`);
      console.log(`   Status: ${product.status}`);
      console.log(`   Active: ${product.isActive}`);
    });
    
  } catch (error) {
    console.error('❌ Query failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testAdminQuery();
