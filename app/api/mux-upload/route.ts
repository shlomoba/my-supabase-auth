import Mux from '@mux/mux-node';
import { createServerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const muxId = process.env.MUX_TOKEN_ID;
  const muxSecret = process.env.MUX_TOKEN_SECRET;
  if (!supabaseUrl || !supabaseKey || !muxId || !muxSecret) {
    return NextResponse.json({ error: 'Server misconfigured' }, { status: 503 });
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: () => {},
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const mux = new Mux({ tokenId: muxId, tokenSecret: muxSecret });

  const origin = request.headers.get('origin') ?? '*';
  const upload = await mux.video.uploads.create({
    cors_origin: origin,
    new_asset_settings: { playback_policies: ['public'] },
  });

  return NextResponse.json({ id: upload.id, url: upload.url });
}
