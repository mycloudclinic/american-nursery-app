require('dotenv').config({ path: '.env.local' });

console.log('--- Environment Variable Test ---');

const apiKey = process.env.GOOGLE_AI_API_KEY;

if (apiKey) {
  console.log('✅ GOOGLE_AI_API_KEY loaded successfully.');
  console.log(`   - First 5 chars: ${apiKey.substring(0, 5)}...`);
  console.log(`   - Last 5 chars: ...${apiKey.substring(apiKey.length - 5)}`);
} else {
  console.log('❌ GOOGLE_AI_API_KEY was not found.');
  console.log('Please ensure it is set correctly in your .env.local file.');
}

console.log('---------------------------------');
