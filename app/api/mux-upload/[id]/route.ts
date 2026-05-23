import Mux from '@mux/mux-node';
import { createServerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET(_request: Request, ctx: RouteContext<'/api/mux-upload/[id]'>) {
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

  const { id } = await ctx.params;
  const mux = new Mux({ tokenId: muxId, tokenSecret: muxSecret });

  const upload = await mux.video.uploads.retrieve(id);

  let playbackId: string | null = null;
  let assetStatus: 'preparing' | 'ready' | 'errored' | null = null;
  if (upload.asset_id) {
    const asset = await mux.video.assets.retrieve(upload.asset_id);
    playbackId = asset.playback_ids?.[0]?.id ?? null;
    assetStatus = asset.status;
  }

  return NextResponse.json({
    status: upload.status,
    assetId: upload.asset_id ?? null,
    assetStatus,
    playbackId,
    error: upload.error?.message ?? null,
  });
}
