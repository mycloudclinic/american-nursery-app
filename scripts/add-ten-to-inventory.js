/*
  One-off utility: add 10 units to every active inventory item.
  Safe: Direct SQL via Prisma; no schema changes.
*/
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Adding +10 units to all active inventory items...');
  const result = await prisma.$executeRawUnsafe(
    'UPDATE "inventory_items" SET "quantity" = COALESCE("quantity", 0) + 10 WHERE "isActive" = true'
  );
  console.log(`Updated rows: ${result}`);
}

main()
  .catch((e) => {
    console.error('Failed to update inventory:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });


