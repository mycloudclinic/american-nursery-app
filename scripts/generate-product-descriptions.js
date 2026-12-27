require('dotenv').config({ path: '.env.local' });

const { PrismaClient } = require('@prisma/client');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const prisma = new PrismaClient();
const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);

// Helper function to add a delay
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function main() {
  console.log('Starting script to generate product content...');

  // 1. Get all products
  const productsToUpdate = await prisma.product.findMany({
    where: {
      isActive: true, // Only update active products
    },
    select: {
      id: true,
      name: true,
      description: true,
    },
  });

  console.log(`Found ${productsToUpdate.length} active products to review and update.`);

  if (productsToUpdate.length === 0) {
    console.log('No active products found. Exiting.');
    return;
  }

  let updatedCount = 0;

  // 2. Iterate through products and generate content
  for (const product of productsToUpdate) {
    try {
      // Check if the description is a generic placeholder
      const isPlaceholder = !product.description || product.description.includes('from ') || product.description.length < 50;
      
      if (!isPlaceholder) {
        // console.log(`- Skipping "${product.name}" as it already has a detailed description.`);
        continue;
      }
      
      updatedCount++;
      console.log(`\nProcessing product: "${product.name}" (ID: ${product.id})`);

      // 3. Simulate web search
      const searchResults = await searchWebForProduct(product.name);
      if (!searchResults) {
        console.warn(`- ⚠️ No search results found for "${product.name}". Skipping.`);
        continue;
      }
      console.log(`- 🌐 Found web results. Generating content...`);

      // 4. Generate content using AI
      const model = genAI.getGenerativeModel({ model: "gemini-1.5-pro" });
      
      const prompt = `
        You are an expert copywriter for a garden center. Your task is to write a compelling, unique, and SEO-friendly product description and detailed plant care instructions.

        Product Name: "${product.name}"

        Information found online:
        ---
        ${searchResults}
        ---

        Based on the information above, please generate a JSON object with two keys: "description" and "careInstructions".
        
        - "description": Write a product description between 100-150 words. It should be engaging for both retail customers and wholesale landscapers, highlighting key features like appearance, growth habits, and ideal uses. Ensure it's unique and does not plagiarize.
        - "careInstructions": Write a detailed paragraph (around 100 words) about plant care. Include specific advice on sun, water, soil, and fertilizing requirements.

        Return the response as a single, clean JSON object. Do not include markdown formatting like \`\`\`json.
        Example format:
        {
          "description": "Your generated description here...",
          "careInstructions": "Your generated care instructions here..."
        }
      `;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      const textResponse = response.text();
      
      let newContent;
      try {
        newContent = JSON.parse(textResponse);
      } catch (e) {
        console.error('- ❌ Failed to parse AI response as JSON:', textResponse);
        continue; // Skip to the next product
      }

      if (!newContent.description || !newContent.careInstructions) {
        throw new Error('AI failed to generate complete content.');
      }
      
      console.log(`- ✨ AI generated new description and care info.`);

      // 5. Update the product in the database
      await prisma.product.update({
        where: { id: product.id },
        data: { 
          description: newContent.description,
          careInstructions: newContent.careInstructions,
        },
      });

      console.log(`- ✅ Successfully updated "${product.name}" in the database.`);

      // Add a delay to avoid overwhelming the API
      await delay(2000); // 2-second delay

    } catch (error) {
      console.error(`- ❌ Failed to process "${product.name}":`, error.message);
    }
  }

  console.log(`\nScript finished. Updated ${updatedCount} products.`);
}

// Placeholder function for web search
async function searchWebForProduct(productName) {
  // In a real implementation, you would use a web scraping library
  // or a search engine API here. For this example, we'll return
  // a placeholder string. A real implementation would be more complex.
  console.log(`- 🔍 Searching online for: "${productName}"`);
  // This is a simplified simulation of what a web search might return.
  return `Information about ${productName}: It is a popular garden plant known for its beautiful foliage and seasonal interest. It typically requires well-drained soil and can thrive in various light conditions depending on the specific cultivar. Often used as a specimen plant or in mixed borders. Gardeners appreciate it for its low maintenance needs once established.`;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
