import Mux from '@mux/mux-node';
import { createServerClient } from '@supabase/auth-helpers-nextjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { CameraButton } from './CameraButton';
import { VideoList, type VideoItem } from './VideoList';

export const dynamic = 'force-dynamic';

async function fetchVideos(): Promise<VideoItem[]> {
  const muxId = process.env.MUX_TOKEN_ID;
  const muxSecret = process.env.MUX_TOKEN_SECRET;
  if (!muxId || !muxSecret) return [];

  const mux = new Mux({ tokenId: muxId, tokenSecret: muxSecret });
  const page = await mux.video.assets.list({ limit: 25 });
  return page.data.map((a) => ({
    assetId: a.id,
    playbackId: a.playback_ids?.[0]?.id ?? null,
    status: a.status,
    duration: a.duration ?? null,
    createdAt: a.created_at,
  }));
}

export default async function Dashboard() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    redirect('/login');
  }

  const cookieStore = await cookies();
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: () => {
        // Server Components cannot set cookies; the proxy refreshes them.
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const videos = await fetchVideos();

  return (
    <div className="p-8 space-y-6">
      <header className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-gray-600">Logged in as: {user.email}</p>
      </header>

      <div className="bg-white p-6 rounded-lg shadow border space-y-6">
        <div>
          <h2 className="text-lg font-semibold mb-4">Your Private Data</h2>
          <p>This content is only visible to authenticated users.</p>
        </div>
        <CameraButton />
      </div>

      <div className="bg-white p-6 rounded-lg shadow border space-y-4">
        <h2 className="text-lg font-semibold">Videos</h2>
        <VideoList videos={videos} />
      </div>
    </div>
  );
}
