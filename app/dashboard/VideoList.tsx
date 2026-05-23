'use client';

import MuxPlayer from '@mux/mux-player-react';

export type VideoItem = {
  assetId: string;
  playbackId: string | null;
  status: 'preparing' | 'ready' | 'errored';
  duration: number | null;
  createdAt: string;
};

function formatDuration(seconds: number | null) {
  if (seconds == null) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatDate(iso: string) {
  const ts = Number(iso);
  const d = Number.isNaN(ts) ? new Date(iso) : new Date(ts * 1000);
  return d.toLocaleString();
}

export function VideoList({ videos }: { videos: VideoItem[] }) {
  if (videos.length === 0) {
    return <p className="text-sm text-gray-600">No videos yet. Record one above and upload it.</p>;
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {videos.map((v) => (
        <li key={v.assetId} className="border rounded-lg p-3 space-y-2 bg-white">
          {v.status === 'ready' && v.playbackId ? (
            <MuxPlayer
              playbackId={v.playbackId}
              metadata={{ video_id: v.assetId }}
              className="w-full rounded overflow-hidden"
            />
          ) : (
            <div className="aspect-video flex items-center justify-center bg-gray-100 rounded text-sm text-gray-600">
              {v.status === 'preparing' ? 'Processing…' : 'Errored'}
            </div>
          )}
          <div className="text-xs text-gray-600 flex justify-between">
            <span>{formatDate(v.createdAt)}</span>
            <span>{formatDuration(v.duration)}</span>
          </div>
          <code className="block text-xs text-gray-500 truncate">{v.assetId}</code>
        </li>
      ))}
    </ul>
  );
}
