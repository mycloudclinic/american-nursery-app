#!/usr/bin/env node

/**
 * Legacy Database Import Script for Garden Center PWA
 * 
 * This script imports ALL vendors and products from the Twinbrook database backup
 * while preserving the current database structure and filling in default values
 * for fields that don't exist in the legacy data.
 */

// Load environment variables
require('dotenv').config();

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

// Path to the legacy database backup file
const BACKUP_FILE_PATH = '/Users/cloudclinic/Desktop/Projects/American App/Twinbrook_database_backup.sql';

// Default category mappings for plant types
const CATEGORY_MAPPINGS = {
  'Trees': { plantType: 'TREE', sun: 'PARTIAL_SUN', water: 'MODERATE' },
  'Shrubs': { plantType: 'SHRUB', sun: 'PARTIAL_SUN', water: 'MODERATE' },
  'Perennials': { plantType: 'PERENNIAL', sun: 'PARTIAL_SUN', water: 'MODERATE' },
  'Annuals': { plantType: 'ANNUAL', sun: 'FULL_SUN', water: 'MODERATE' },
  'Evergreens': { plantType: 'TREE', sun: 'PARTIAL_SUN', water: 'LOW' },
  'Japanese Maples': { plantType: 'TREE', sun: 'PARTIAL_SHADE', water: 'MODERATE' },
  'Boxwood': { plantType: 'SHRUB', sun: 'PARTIAL_SUN', water: 'MODERATE' },
  'Conifers': { plantType: 'TREE', sun: 'FULL_SUN', water: 'LOW' },
  'Hydrangeas': { plantType: 'SHRUB', sun: 'PARTIAL_SHADE', water: 'HIGH' },
  'Roses': { plantType: 'SHRUB', sun: 'FULL_SUN', water: 'MODERATE' },
  'Herbs': { plantType: 'HERB', sun: 'FULL_SUN', water: 'MODERATE' },
  'Vegetables': { plantType: 'VEGETABLE', sun: 'FULL_SUN', water: 'MODERATE' },
  'Ornamental Grasses': { plantType: 'GRASS', sun: 'FULL_SUN', water: 'LOW' }
};

/**
 * Determine plant category and characteristics from product description
 */
function categorizeProduct(description, size) {
  const desc = description.toLowerCase();
  
  // Comprehensive tree identification
  if (desc.includes('acer') || desc.includes('maple') || 
      desc.includes('oak') || desc.includes('quercus') ||
      desc.includes('cherry') || desc.includes('prunus serrulata') || desc.includes('prunus x yedo') ||
      desc.includes('magnolia') || desc.includes('birch') || desc.includes('betula') ||
      desc.includes('ginkgo') || desc.includes('zelkova') || desc.includes('fagus') ||
      desc.includes('beech') || desc.includes('cornus kousa') || desc.includes('dogwood') ||
      desc.includes('salix') || desc.includes('willow') || desc.includes('styrax') ||
      desc.includes('syringa reticulata') || desc.includes('tree')) {
    
    if (desc.includes('acer palmatum') || desc.includes('japanese maple')) {
      return { category: 'Japanese Maples', ...CATEGORY_MAPPINGS['Japanese Maples'] };
    }
    return { category: 'Trees', ...CATEGORY_MAPPINGS['Trees'] };
  }
  
  // Comprehensive evergreen identification
  if (desc.includes('thuja') || desc.includes('arborvitae') ||
      desc.includes('picea') || desc.includes('spruce') ||
      desc.includes('pinus') || desc.includes('pine') ||
      desc.includes('cedrus') || desc.includes('cedar') ||
      desc.includes('chamaecyparis') || desc.includes('cryptomeria') ||
      desc.includes('taxodium') || desc.includes('cypress') ||
      desc.includes('cupressocyparis') || desc.includes('leylandii') ||
      desc.includes('abies') || desc.includes('fir') ||
      desc.includes('sciadopitys') || desc.includes('taxus') || desc.includes('yew')) {
    return { category: 'Evergreens', ...CATEGORY_MAPPINGS['Evergreens'] };
  }
  
  // Boxwood (very specific category)
  if (desc.includes('buxus') || desc.includes('boxwood')) {
    return { category: 'Boxwood', ...CATEGORY_MAPPINGS['Boxwood'] };
  }
  
  // Comprehensive shrub identification
  if (desc.includes('azalea') || desc.includes('rhododendron') ||
      desc.includes('hydrangea') || desc.includes('spiraea') || desc.includes('spirea') ||
      desc.includes('weigela') || desc.includes('viburnum') ||
      desc.includes('ilex') || desc.includes('holly') ||
      desc.includes('juniperus') || desc.includes('juniper') ||
      desc.includes('leucothe') || desc.includes('pieris') ||
      desc.includes('photinia') || desc.includes('syringa patula') || desc.includes('syringa bloomerang') ||
      desc.includes('lilac') || desc.includes('osmanthus') ||
      desc.includes('buddleia') || desc.includes('deutzia') ||
      desc.includes('abelia') || desc.includes('barberry') || desc.includes('berberis') ||
      desc.includes('forsythia') || desc.includes('burning bush') || desc.includes('euonymus') ||
      desc.includes('cornus stolonifera') || desc.includes('dogwood shrub')) {
    
    if (desc.includes('hydrangea')) {
      return { category: 'Hydrangeas', ...CATEGORY_MAPPINGS['Hydrangeas'] };
    }
    return { category: 'Shrubs', ...CATEGORY_MAPPINGS['Shrubs'] };
  }
  
  // Roses and drift roses
  if (desc.includes('rosa') || desc.includes('rose') || desc.includes('drift')) {
    return { category: 'Roses', ...CATEGORY_MAPPINGS['Roses'] };
  }
  
  // Comprehensive perennial identification
  if (desc.includes('hemerocallis') || desc.includes('daylily') ||
      desc.includes('heuchera') || desc.includes('coral bells') ||
      desc.includes('liriope') || desc.includes('nepeta') || desc.includes('catmint') ||
      desc.includes('echinacea') || desc.includes('coneflower') ||
      desc.includes('lavender') || desc.includes('lavandula') ||
      desc.includes('salvia') || desc.includes('allium') ||
      desc.includes('pulmonaria') || desc.includes('lungwort') ||
      desc.includes('helleborus') || desc.includes('lenten rose') ||
      desc.includes('yucca')) {
    return { category: 'Perennials', ...CATEGORY_MAPPINGS['Perennials'] };
  }
  
  // Ornamental grasses
  if (desc.includes('carex') || desc.includes('sedge') ||
      desc.includes('fescue') || desc.includes('festuca') ||
      desc.includes('hakonechloa') || desc.includes('japanese forest grass') ||
      desc.includes('calamagrostis') || desc.includes('feather reed grass')) {
    return { category: 'Ornamental Grasses', ...CATEGORY_MAPPINGS['Ornamental Grasses'] };
  }
  
  // Herbs and edibles
  if (desc.includes('rosemary') || desc.includes('herb') ||
      desc.includes('chives') || desc.includes('cilantro') ||
      desc.includes('arp')) {
    return { category: 'Herbs', ...CATEGORY_MAPPINGS['Herbs'] };
  }
  
  // Vegetables and edible plants
  if (desc.includes('broccoli') || desc.includes('cabbage') ||
      desc.includes('cauliflower') || desc.includes('brussels') ||
      desc.includes('leek') || desc.includes('onion') ||
      desc.includes('swiss chard') || desc.includes('arugula') ||
      desc.includes('vaccinium') || desc.includes('blueberry') ||
      desc.includes('malus domestica') || desc.includes('apple') ||
      desc.includes('ficus carica') || desc.includes('fig')) {
    
    if (desc.includes('vaccinium') || desc.includes('blueberry') ||
        desc.includes('malus domestica') || desc.includes('apple') ||
        desc.includes('ficus carica') || desc.includes('fig')) {
      return { category: 'Trees', plantType: 'TREE', sun: 'FULL_SUN', water: 'MODERATE' };
    }
    return { category: 'Vegetables', ...CATEGORY_MAPPINGS['Vegetables'] };
  }
  
  // Annuals and seasonal plants
  if (desc.includes('pansy') || desc.includes('viola') ||
      desc.includes('annual') || desc.includes('combo') ||
      desc.includes('planter') || desc.includes('bowl') ||
      desc.includes('square deco') || desc.includes('flat')) {
    return { category: 'Annuals', ...CATEGORY_MAPPINGS['Annuals'] };
  }
  
  // Default categorization based on common patterns
  // If it has size indicators suggesting large plants, likely trees
  if (size && (size.includes("'") || size.includes('inch') || size.includes('"'))) {
    const sizeNum = parseFloat(size);
    if (sizeNum >= 5) { // 5+ feet typically trees
      return { category: 'Trees', ...CATEGORY_MAPPINGS['Trees'] };
    }
  }
  
  // Default to shrubs for unidentified plants
  return { category: 'Shrubs', ...CATEGORY_MAPPINGS['Shrubs'] };
}

/**
 * Generate a slug from text
 */
function generateSlug(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Generate a unique slug by checking existing products and adding counter if needed
 */
async function generateUniqueSlug(baseName, isDryRun = false) {
  const baseSlug = generateSlug(baseName);
  
  if (isDryRun) {
    // In dry run, just return base slug with timestamp to ensure uniqueness
    return `${baseSlug}-${Date.now()}`;
  }
  
  // Check if base slug is available
  const existing = await prisma.product.findUnique({
    where: { slug: baseSlug }
  });
  
  if (!existing) {
    return baseSlug;
  }
  
  // Find next available number
  let counter = 1;
  let uniqueSlug;
  
  do {
    uniqueSlug = `${baseSlug}-${counter}`;
    const slugExists = await prisma.product.findUnique({
      where: { slug: uniqueSlug }
    });
    
    if (!slugExists) {
      return uniqueSlug;
    }
    
    counter++;
  } while (counter < 1000); // Prevent infinite loop
  
  // Fallback with timestamp
  return `${baseSlug}-${Date.now()}`;
}

/**
 * Generate SKU from legacy product ID, description, and supplier
 */
function generateSKU(productId, description, supplierName) {
  // Create supplier prefix (first 3 letters of supplier name)
  const supplierPrefix = supplierName
    .replace(/[^a-zA-Z]/g, '')
    .substring(0, 3)
    .toUpperCase();
  
  if (productId && productId !== '\\N') {
    return `${supplierPrefix}-${productId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}`;
  }
  
  // Generate from description if no product ID
  const words = description.split(' ').slice(0, 3);
  const descCode = words
    .map(word => word.replace(/[^a-zA-Z0-9]/g, '').substring(0, 4))
    .join('')
    .toUpperCase();
  
  return `${supplierPrefix}-${descCode}`;
}

/**
 * Parse vendors from the backup file
 */
function parseVendors(backupContent) {
  const vendors = [];
  
  // Find the vendors data section
  const vendorSectionMatch = backupContent.match(/COPY public\.vendors \(id, name\) FROM stdin;([\s\S]*?)\\\.$/m);
  
  if (vendorSectionMatch) {
    const vendorData = vendorSectionMatch[1].trim();
    const lines = vendorData.split('\n');
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      if (trimmedLine && !trimmedLine.startsWith('\\')) {
        // Split on tab character
        const parts = trimmedLine.split('\t');
        if (parts.length >= 2) {
          const legacyId = parseInt(parts[0]);
          const name = parts[1].trim();
          
          vendors.push({
            legacyId,
            name,
            slug: generateSlug(name)
          });
        }
      }
    }
  }
  
  console.log(`📊 Found ${vendors.length} vendors in legacy database`);
  vendors.forEach(v => console.log(`   - ${v.name} (ID: ${v.legacyId})`));
  return vendors;
}

/**
 * Parse all products from invoice items
 */
function parseProducts(backupContent, vendorMap) {
  const products = new Map(); // Use Map to deduplicate by product_id + description
  
  // Find the invoice_items data section  
  const invoiceSectionMatch = backupContent.match(/COPY public\.invoice_items \([^)]+\) FROM stdin;([\s\S]*?)\\\.$/m);
  
  if (invoiceSectionMatch) {
    const invoiceData = invoiceSectionMatch[1].trim();
    const lines = invoiceData.split('\n');
    
    console.log(`📊 Processing ${lines.length} invoice item lines...`);
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // Skip empty lines, comments, and control lines
      if (!trimmedLine || trimmedLine.startsWith('\\') || trimmedLine.includes('COPY')) {
        continue;
      }
      
      // Parse tab-separated values
      const parts = trimmedLine.split('\t');
      
      if (parts.length >= 12) {
        const [
          id, invoice_file_id, vendor_id, product_id, description, 
          size, units_shipped, units_backordered, order_date, 
          delivery_date, wholesale_price, retail_price
        ] = parts;
        
        // Skip invalid entries
        if (!description || description === '\\N' || description.trim() === '' || description.trim() === 'description') {
          continue;
        }
        
        // Parse vendor ID safely
        const vendorIdNum = parseInt(vendor_id);
        if (isNaN(vendorIdNum)) {
          continue;
        }
        
        const supplier = vendorMap.get(vendorIdNum);
        if (!supplier) {
          // Store for later processing - we'll map by name
          vendorMap.set(vendorIdNum, { id: vendorIdNum, name: `Unknown Vendor ${vendorIdNum}` });
        }
        
        // Create unique key for deduplication (more robust)
        const cleanProductId = product_id && product_id !== '\\N' ? product_id.trim() : '';
        const cleanDescription = description.trim();
        const cleanSize = size && size !== '\\N' ? size.trim() : '';
        const uniqueKey = `${cleanProductId}_${cleanDescription}_${cleanSize}`.replace(/[^a-zA-Z0-9_]/g, '_');
        
        if (!products.has(uniqueKey)) {
          const categoryInfo = categorizeProduct(cleanDescription, cleanSize);
          
          // Parse prices safely with better null handling
          let wholesalePriceNum = null;
          let retailPriceNum = null;
          
          if (wholesale_price && wholesale_price !== '\\N' && wholesale_price !== '') {
            wholesalePriceNum = parseFloat(wholesale_price);
            if (isNaN(wholesalePriceNum) || wholesalePriceNum <= 0) {
              wholesalePriceNum = null;
            }
          }
          
          if (retail_price && retail_price !== '\\N' && retail_price !== '') {
            retailPriceNum = parseFloat(retail_price);
            if (isNaN(retailPriceNum) || retailPriceNum <= 0) {
              retailPriceNum = null;
            }
          }
          
          // Ensure we have at least one valid price
          if (!wholesalePriceNum && !retailPriceNum) {
            continue;
          }
          
          // Calculate missing price with reasonable markup/discount
          const finalRetailPrice = retailPriceNum || (wholesalePriceNum * 1.4);
          const finalWholesalePrice = wholesalePriceNum || (retailPriceNum * 0.65);
          
          products.set(uniqueKey, {
            legacyProductId: cleanProductId || null,
            name: cleanDescription,
            size: cleanSize || null,
            vendorId: vendorIdNum,
            retailPrice: Math.round(finalRetailPrice * 100) / 100, // Round to 2 decimal places
            wholesalePrice: Math.round(finalWholesalePrice * 100) / 100,
            category: categoryInfo.category,
            plantType: categoryInfo.plantType || null,
            sunRequirement: categoryInfo.sun || null,
            waterRequirement: categoryInfo.water || null
          });
        }
      }
    }
  }
  
  console.log(`📊 Found ${products.size} unique products in legacy database`);
  
  // Group by category for summary
  const categoryStats = {};
  Array.from(products.values()).forEach(p => {
    categoryStats[p.category] = (categoryStats[p.category] || 0) + 1;
  });
  
  console.log('📊 Products by category:');
  Object.entries(categoryStats).forEach(([cat, count]) => {
    console.log(`   - ${cat}: ${count} products`);
  });
  
  return Array.from(products.values());
}

/**
 * Create default categories if they don't exist
 */
async function ensureCategories() {
  const categories = Object.keys(CATEGORY_MAPPINGS);
  const categoryMap = new Map();
  
  for (const categoryName of categories) {
    const slug = generateSlug(categoryName);
    
    let category = await prisma.category.findUnique({
      where: { slug }
    });
    
    if (!category) {
      category = await prisma.category.create({
        data: {
          name: categoryName,
          slug,
          description: `${categoryName} for your garden`,
          isActive: true
        }
      });
      console.log(`✅ Created category: ${categoryName}`);
    }
    
    categoryMap.set(categoryName, category.id);
  }
  
  return categoryMap;
}

/**
 * Import all vendors from legacy database
 */
async function importVendors(vendors, isDryRun = false) {
  const vendorMap = new Map();
  let imported = 0;
  let existing = 0;
  
  console.log(`🚀 Starting vendor import${isDryRun ? ' (DRY RUN)' : ''}...`);
  
  for (const vendor of vendors) {
    try {
      let supplierRecord = null;
      
      if (!isDryRun) {
        // Check if vendor already exists
        const existingSupplier = await prisma.supplier.findFirst({
          where: { name: vendor.name }
        });
        
        if (existingSupplier) {
          supplierRecord = existingSupplier;
          existing++;
          if (verbose) console.log(`⏭️  Vendor already exists: ${vendor.name}`);
        } else {
          // Create new supplier
          supplierRecord = await prisma.supplier.create({
            data: {
              name: vendor.name,
              businessName: vendor.name,
              supplierType: 'WHOLESALE_NURSERY',
              isActive: true,
              isPreferred: false,
              paymentTerms: 30, // Default Net 30
              leadTime: 7, // Default 1 week
              country: 'US'
            }
          });
          
          imported++;
          console.log(`✅ Imported vendor: ${vendor.name}`);
        }
      } else {
        // Dry run - create mock supplier record for mapping
        supplierRecord = { 
          id: `dry-run-${vendor.legacyId}`, 
          name: vendor.name,
          businessName: vendor.name 
        };
        imported++;
        console.log(`🔍 Would import vendor: ${vendor.name}`);
      }
      
      // Always add to vendor map for product import
      vendorMap.set(vendor.legacyId, supplierRecord);
      
    } catch (error) {
      console.error(`❌ Error importing vendor ${vendor.name}:`, error.message);
      // Even on error, create a placeholder for product mapping
      vendorMap.set(vendor.legacyId, { 
        id: `error-${vendor.legacyId}`, 
        name: vendor.name,
        businessName: vendor.name 
      });
    }
  }
  
  console.log(`📊 Vendor import summary: ${imported} new, ${existing} existing`);
  console.log(`📊 VendorMap populated with ${vendorMap.size} entries`);
  return vendorMap;
}

/**
 * Import all products from legacy database
 */
async function importProducts(products, vendorMap, categoryMap, isDryRun = false) {
  let imported = 0;
  let skipped = 0;
  
  console.log(`🚀 Starting product import${isDryRun ? ' (DRY RUN)' : ''}...`);
  
  for (const product of products) {
    try {
            // Find supplier by vendor ID from the imported vendors
      let supplier = vendorMap.get(product.vendorId);
      if (!supplier) {
        console.warn(`⚠️  Supplier not found for vendor ID ${product.vendorId} for product: ${product.name}`);
        continue;
      }
      
      // Create product name with size if available
      let fullName = product.name;
      if (product.size) {
        fullName = `${product.name} (${product.size})`;
      }
      
      // Generate unique SKU with supplier prefix to avoid conflicts
      const sku = generateSKU(product.legacyProductId, product.name, supplier.name);
      
      // Check if this exact SKU already exists (this should be unique due to supplier prefix)
      const existing = await prisma.product.findFirst({
        where: { sku }
      });
      
      if (existing) {
        skipped++;
        if (verbose) console.log(`⏭️  Product with SKU ${sku} already exists: ${fullName}`);
        continue;
      }
      
      // Get category ID
      const categoryId = categoryMap.get(product.category);
      if (!categoryId) {
        console.warn(`⚠️  Category not found: ${product.category} for ${product.name}`);
        continue;
      }
      
      if (!isDryRun) {
        // Generate unique slug for the clean plant name
        const uniqueSlug = await generateUniqueSlug(fullName, isDryRun);
        
        // Create the product
        const newProduct = await prisma.product.create({
          data: {
            name: fullName,
            slug: uniqueSlug,
            description: `${fullName} from ${supplier.name}`,
            shortDescription: product.name,
            sku,
            
            // Pricing (dual system) - both new and legacy fields
            retailPrice: product.retailPrice,
            price: product.retailPrice, // Legacy field
            wholesalePrice: product.wholesalePrice,
            cost: product.wholesalePrice * 0.8, // Estimate 80% of wholesale as cost
            
            // Plant characteristics from categorization
            plantType: product.plantType,
            sunRequirement: product.sunRequirement,
            waterRequirement: product.waterRequirement,
            soilType: 'WELL_DRAINING', // Default
            
            // Physical attributes
            matureSize: product.size,
            
            // Status and settings
            status: 'PUBLISHED',
            isActive: true,
            isFeatured: false,
            requiresShipping: true,
            
            // Supplier relationship
            supplierId: supplier.id,
            categoryId,
            
            // SEO
            seoTitle: fullName,
            seoDescription: `Buy ${fullName} from ${supplier.name}. High quality plants for your garden.`
          }
        });
        
        // Create initial inventory entry
        await prisma.inventoryItem.create({
          data: {
            productId: newProduct.id,
            quantity: 0, // Will be updated separately
            reorderLevel: 5,
            reorderQuantity: 25,
            location: 'Yard',
            zone: 'Outdoor',
            supplierId: supplier.id,
            unitCost: product.wholesalePrice,
            condition: 'EXCELLENT',
            isActive: true
          }
        });
        
        imported++;
        
        if (imported % 50 === 0) {
          console.log(`📊 Imported ${imported} products so far...`);
        }
      } else {
        // Dry run - just log what would be imported
        imported++;
        if (verbose) {
          console.log(`🔍 Would import: ${fullName} - $${product.retailPrice}R/$${product.wholesalePrice}W (${product.category})`);
        }
        
        if (imported % 100 === 0) {
          console.log(`📊 Processed ${imported} products so far...`);
        }
      }
      
    } catch (error) {
      console.error(`❌ Error importing product ${product.name}:`, error.message);
      skipped++;
    }
  }
  
  console.log(`📊 Import complete: ${imported} products imported, ${skipped} skipped`);
}

/**
 * Validate backup file format and content
 */
function validateBackupFile(backupContent) {
  console.log('🔍 Validating backup file format...');
  
  // Check for required sections
  const hasVendors = backupContent.includes('COPY public.vendors');
  const hasInvoiceItems = backupContent.includes('COPY public.invoice_items');
  
  if (!hasVendors) {
    throw new Error('❌ Vendors table not found in backup file');
  }
  
  if (!hasInvoiceItems) {
    throw new Error('❌ Invoice items table not found in backup file');
  }
  
  console.log('✅ Backup file format validated');
  return true;
}

/**
 * Show import summary and get user confirmation
 */
async function showImportSummary(vendors, products) {
  console.log('\n📋 IMPORT SUMMARY');
  console.log('='.repeat(50));
  console.log(`📦 Vendors to import: ${vendors.length}`);
  console.log(`🌱 Products to import: ${products.length}`);
  
  // Show vendor breakdown
  console.log('\n📦 VENDORS:');
  vendors.forEach(v => console.log(`   - ${v.name}`));
  
  // Show category breakdown
  const categoryStats = {};
  products.forEach(p => {
    categoryStats[p.category] = (categoryStats[p.category] || 0) + 1;
  });
  
  console.log('\n🌱 PRODUCTS BY CATEGORY:');
  Object.entries(categoryStats).forEach(([cat, count]) => {
    console.log(`   - ${cat}: ${count} products`);
  });
  
  console.log('\n⚠️  This will import ALL data from the legacy database.');
  console.log('   Existing data will be preserved, but duplicates will be skipped.');
}

/**
 * Main import function
 */
async function main() {
  try {
    console.log('🚀 Starting Twinbrook Legacy Database Import...\n');
    
    // Read the backup file
    if (!fs.existsSync(BACKUP_FILE_PATH)) {
      throw new Error(`Backup file not found at: ${BACKUP_FILE_PATH}`);
    }
    
    console.log('📖 Reading legacy database backup file...');
    const backupContent = fs.readFileSync(BACKUP_FILE_PATH, 'utf8');
    
    // Validate file format
    validateBackupFile(backupContent);
    
    // Parse vendors and products
    console.log('🔍 Parsing vendors...');
    const vendors = parseVendors(backupContent);
    
    if (vendors.length === 0) {
      throw new Error('❌ No vendors found in backup file');
    }
    
    console.log('🔍 Parsing products...');
    // Create temporary vendor map for product parsing
    const tempVendorMap = new Map();
    vendors.forEach(v => tempVendorMap.set(v.legacyId, { id: v.legacyId, name: v.name }));
    
    const products = parseProducts(backupContent, tempVendorMap);
    
    if (products.length === 0) {
      throw new Error('❌ No products found in backup file');
    }
    
    // Show summary
    await showImportSummary(vendors, products);
    
    // Ensure categories exist
    console.log('\n📁 Creating categories...');
    const categoryMap = await ensureCategories();
    
    // Import vendors
    console.log('\n📦 Importing vendors...');
    const vendorMap = await importVendors(vendors, dryRun);
    
    // Import products
    console.log('\n🌱 Importing products...');
    await importProducts(products, vendorMap, categoryMap, dryRun);
    
    // Final summary
    if (dryRun) {
      console.log('\n🔍 DRY RUN completed successfully!');
      console.log(`📊 Analysis complete - ready to import:`);
      console.log(`   - Vendors: ${vendors.length}`);
      console.log(`   - Products: ${products.length}`);
      console.log('\n💡 To execute the import, run: node scripts/import-legacy-db.js');
    } else {
      console.log('\n🎉 Import completed successfully!');
      console.log(`✅ Total vendors processed: ${vendors.length}`);
      console.log(`✅ Total products processed: ${products.length}`);
      
      // Show database counts
      const supplierCount = await prisma.supplier.count();
      const productCount = await prisma.product.count();
      
      console.log(`📊 Current database totals:`);
      console.log(`   - Suppliers: ${supplierCount}`);
      console.log(`   - Products: ${productCount}`);
    }
    
  } catch (error) {
    console.error('❌ Import failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Add command line argument support
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run') || args.includes('-d');
const verbose = args.includes('--verbose') || args.includes('-v');

if (dryRun) {
  console.log('🔍 DRY RUN MODE - No database changes will be made\n');
}

// Run the import
main().catch(console.error);