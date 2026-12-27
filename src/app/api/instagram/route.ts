import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/instagram
 * Server-side proxy for Instagram Basic Display API
 * Reads INSTAGRAM_USER_ID and INSTAGRAM_ACCESS_TOKEN from env
 * Returns a normalized list of media items
 */
export async function GET(_request: NextRequest) {
  try {
    const userId = process.env.INSTAGRAM_USER_ID;
    const token = process.env.INSTAGRAM_ACCESS_TOKEN;

    if (!userId || !token) {
      return NextResponse.json({ items: [] }, { status: 200 });
    }

    const params = new URLSearchParams({
      fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp',
      access_token: token,
      limit: '24',
    });
    const url = `https://graph.instagram.com/${userId}/media?${params.toString()}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      return NextResponse.json({ items: [] }, { status: 200 });
    }
    const data = await res.json();
    const items = (data?.data || []).map((m: any) => ({
      id: m.id,
      caption: m.caption || '',
      type: m.media_type,
      url: m.media_url || m.thumbnail_url,
      thumb: m.thumbnail_url || m.media_url,
      permalink: m.permalink,
      timestamp: m.timestamp,
    }));

    return NextResponse.json({ items }, { status: 200 });
  } catch (e) {
    return NextResponse.json({ items: [] }, { status: 200 });
  }
}


