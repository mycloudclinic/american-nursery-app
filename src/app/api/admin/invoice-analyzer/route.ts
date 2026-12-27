import { NextRequest, NextResponse } from 'next/server';
import { requireRoleIn } from '@/lib/auth/guard';
import OpenAI from 'openai';
import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Created on first use so the build does not fail when OPENAI_API_KEY is unset.
let openaiClient: OpenAI | null = null;
function getOpenAI(): OpenAI {
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openaiClient;
}

const SYSTEM_PROMPT = `You are an expert invoice data extractor for a wholesale plant nursery / garden center.
You will receive one or more images of vendor invoices, packing slips, price sheets, or order confirmations.

IMPORTANT: Nursery invoices typically have BOTH a wholesale/cost price AND a retail/list price for each item. Look carefully for multiple price columns — they may be labeled "Cost", "Wholesale", "Unit Price", "Price", "Retail", "List", "SRP", "MSRP", "Each", or similar. Extract ALL prices you see for each line item.

The document may be rotated or sideways — read it in whatever orientation the text flows naturally.

Extract EVERY single line item into a JSON array. Each object MUST have these fields:
- vendor_name (string) – the supplier / vendor name from the invoice header or letterhead
- product_id (string) – SKU, item number, product code, or catalog number. Use "" if not visible.
- description (string) – full plant/product name exactly as printed on the invoice
- size (string) – container size (#1, #3, #5, #7, #10, #15, #20, #25), caliper, height range, B&B, bare root, pot size, etc. Use "" if unclear.
- units_ordered (number | null) – quantity ordered
- units_shipped (number | null) – quantity shipped / delivered / received
- units_backordered (number | null) – quantity backordered
- wholesale_price (number | null) – the LOWER price: cost, wholesale, unit cost, or "each" price paid by the buyer
- retail_price (number | null) – the HIGHER price: retail, list, SRP, suggested retail, or sell price
- order_date (string | null) – date ordered, in original format
- delivery_date (string | null) – ship date or delivery date
- invoice_number (string | null) – invoice #, PO #, or order #

Rules:
1. Return ONLY valid JSON: { "items": [...], "invoice_meta": { "vendor_name": string, "invoice_number": string|null, "invoice_date": string|null, "total_amount": number|null } }
2. Extract EVERY line item — do not skip any rows. Count them carefully.
3. Be precise with numbers. Strip dollar signs ($), commas, and whitespace before converting.
4. If handwritten corrections or cross-outs are visible, use the corrected/updated value.
5. If a price column exists but a specific row's cell is empty or illegible, use null — but still include the row.
6. Do NOT invent or guess data. Only extract what is actually visible.
7. For multi-page invoices across multiple images, combine ALL items into one array.
8. Return raw JSON only — no markdown fences, no commentary, no explanation.`;

/**
 * Uploads a base64 data URL to Cloudinary, which handles HEIC/HEIF and all
 * other formats natively. Returns a JPEG URL that OpenAI can read.
 */
async function uploadToCloudinary(dataUrl: string): Promise<{ url: string; publicId: string }> {
  const result = await cloudinary.uploader.upload(dataUrl, {
    folder: 'invoice-analyzer',
    format: 'jpg',
    quality: 90,
    transformation: [{ width: 2400, crop: 'limit' }],
  });
  return { url: result.secure_url, publicId: result.public_id };
}

/**
 * POST /api/admin/invoice-analyzer
 * Accepts base64 invoice images (any format including HEIC).
 * Uploads to Cloudinary for format conversion, then sends URLs to GPT-4o Vision.
 */
export async function POST(request: NextRequest) {
  const uploadedIds: string[] = [];

  try {
    const { error } = await requireRoleIn([
      'ADMIN', 'MANAGER', 'ORDERING_MANAGER', 'INVENTORY_MANAGER',
    ]);
    if (error) return error;

    const body = await request.json();
    const { images } = body as { images: string[] };

    if (!images?.length) {
      return NextResponse.json({ error: 'At least one image is required' }, { status: 400 });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: 'OpenAI API key not configured' }, { status: 500 });
    }

    // Upload all images to Cloudinary — handles HEIC, TIFF, BMP, everything
    const uploaded = await Promise.all(
      images.map(async (img, i) => {
        try {
          const result = await uploadToCloudinary(img);
          uploadedIds.push(result.publicId);
          return result.url;
        } catch (err) {
          console.error(`[Invoice Analyzer] Cloudinary upload failed for image ${i + 1}:`, err);
          throw new Error(`Image ${i + 1} could not be uploaded. Please try a different file.`);
        }
      }),
    );

    // Send Cloudinary URLs to GPT-4o Vision (much smaller payload than base64)
    const imageContent: OpenAI.ChatCompletionContentPart[] = uploaded.map((url) => ({
      type: 'image_url' as const,
      image_url: { url, detail: 'high' as const },
    }));

    const response = await getOpenAI().chat.completions.create({
      model: 'gpt-4o',
      max_tokens: 16384,
      temperature: 0,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: `Extract ALL line items from ${images.length > 1 ? 'these invoice images' : 'this invoice image'}. For each item, capture BOTH the wholesale/cost price AND the retail/list price. Do not skip any rows or prices.` },
            ...imageContent,
          ],
        },
      ],
    });

    const raw = response.choices[0]?.message?.content?.trim() || '';
    const cleaned = raw.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/i, '');

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return NextResponse.json({ error: 'Failed to parse AI response', raw }, { status: 502 });
    }

    return NextResponse.json({
      items: parsed.items || [],
      invoice_meta: parsed.invoice_meta || null,
      image_count: images.length,
    });
  } catch (err) {
    console.error('[Invoice Analyzer] Error:', err);
    return NextResponse.json(
      { error: 'Failed to analyze invoice', details: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  } finally {
    // Clean up uploaded images from Cloudinary (fire-and-forget)
    for (const id of uploadedIds) {
      cloudinary.uploader.destroy(id).catch(() => {});
    }
  }
}
