/*
  Backfill script: Adds products.sizeLabel column (if not exists) and populates it from product names
  Safe: Uses direct SQL to add the column; no Prisma migration involved.
*/

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function parseSize(name) {
  if (!name) return null;
  const paren = name.match(/\(([^)]*?)\)/g);
  if (paren) {
    const hit = paren
      .map(p => p.replace(/[()]/g, '').trim())
      .find(p => /(\d|gal|gallon|ft|'|inch|in)/i.test(p));
    if (hit) {
      const quals = [];
      if (!/\bheavy\b/i.test(hit) && /\bheavy\b/i.test(name)) quals.push('heavy');
      if (!/\bB\s*&\s*B\b/i.test(hit) && /\bB\s*&\s*B\b/i.test(name)) quals.push('B&B');
      if (!/\bStd\b/i.test(hit) && /\bStd\b/i.test(name)) quals.push('Std');
      return (hit + (quals.length ? ' ' + quals.join(' ') : '')).trim();
    }
  }
  const n = name.toLowerCase();
  const isHeavy = /\bheavy\b/i.test(name);
  const isBB = /\bB\s*&\s*B\b/i.test(name);
  const isStd = /\bStd\b/i.test(name);
  const heightRange = n.match(/(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/);
  if (heightRange) return `${heightRange[1]}-${heightRange[2]}'${isHeavy ? ' heavy' : ''}${isBB ? ' B&B' : ''}${isStd ? ' Std' : ''}`.trim();
  const singleFeet = n.match(/(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/);
  if (singleFeet) return `${singleFeet[1]}'${isHeavy ? ' heavy' : ''}${isBB ? ' B&B' : ''}${isStd ? ' Std' : ''}`.trim();
  const inches = n.match(/(\d+(?:\.\d+)?)\s*(?:\"|in|inch)/);
  if (inches) return `${inches[1]}"${isHeavy ? ' heavy' : ''}${isBB ? ' B&B' : ''}${isStd ? ' Std' : ''}`.trim();
  const hash = n.match(/#\s?(\d+(?:\.\d+)?)/);
  if (hash) return `#${hash[1]}${isHeavy ? ' heavy' : ''}${isBB ? ' B&B' : ''}${isStd ? ' Std' : ''}`.trim();
  const gal = n.match(/(\d+(?:\.\d+)?)\s*(?:g|gal|gallon)s?/);
  if (gal) return `${gal[1]} gal${isHeavy ? ' heavy' : ''}${isBB ? ' B&B' : ''}${isStd ? ' Std' : ''}`.trim();
  return null;
}

async function main() {
  console.log('Ensuring sizeLabel column exists...');
  await prisma.$executeRawUnsafe('ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "sizeLabel" text');

  console.log('Fetching products...');
  const products = await prisma.$queryRawUnsafe('SELECT id, name FROM "products"');

  let updated = 0;
  for (const p of products) {
    const label = parseSize(p.name || '') || null;
    await prisma.$executeRawUnsafe('UPDATE "products" SET "sizeLabel" = $1 WHERE id = $2', label, p.id);
    updated++;
    if (updated % 200 === 0) console.log(`Processed ${updated} products...`);
  }

  console.log(`Completed. Updated ${updated} products with sizeLabel.`);
}

main()
  .catch((e) => {
    console.error('Backfill failed:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


