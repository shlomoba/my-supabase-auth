'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import MuxPlayer from '@mux/mux-player-react';

export function CameraButton() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingBlobRef = useRef<Blob | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedId, setUploadedId] = useState<string | null>(null);
  const [assetId, setAssetId] = useState<string | null>(null);
  const [playbackId, setPlaybackId] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  useEffect(() => {
    return () => {
      if (recordingUrl) URL.revokeObjectURL(recordingUrl);
    };
  }, [recordingUrl]);

  const open = async () => {
    setError(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setStream(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to open camera');
    }
  };

  const close = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
    setRecording(false);
  };

  const startRecording = () => {
    if (!stream) return;
    setError(null);
    if (recordingUrl) {
      URL.revokeObjectURL(recordingUrl);
      setRecordingUrl(null);
    }
    setUploadedId(null);
    setAssetId(null);
    setPlaybackId(null);
    recordingBlobRef.current = null;
    try {
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
        recordingBlobRef.current = blob;
        setRecordingUrl(URL.createObjectURL(blob));
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start recording');
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  const pollForAsset = async (id: string) => {
    setPolling(true);
    const deadline = Date.now() + 5 * 60 * 1000;
    try {
      while (Date.now() < deadline) {
        const res = await fetch(`/api/mux-upload/${id}`);
        if (!res.ok) throw new Error(`Status check failed (${res.status})`);
        const data = (await res.json()) as {
          status: string;
          assetId: string | null;
          assetStatus: 'preparing' | 'ready' | 'errored' | null;
          playbackId: string | null;
          error: string | null;
        };
        if (data.error) throw new Error(data.error);
        if (data.status === 'errored' || data.status === 'cancelled' || data.status === 'timed_out') {
          throw new Error(`Upload ${data.status}`);
        }
        if (data.assetStatus === 'errored') {
          throw new Error('Asset processing failed');
        }
        if (data.assetId) {
          setAssetId(data.assetId);
        }
        if (data.assetStatus === 'ready') {
          setPlaybackId(data.playbackId);
          router.refresh();
          return;
        }
        await new Promise((r) => setTimeout(r, 2000));
      }
      throw new Error('Timed out waiting for asset');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Polling failed');
    } finally {
      setPolling(false);
    }
  };

  const uploadToMux = async () => {
    const blob = recordingBlobRef.current;
    if (!blob) return;
    setError(null);
    setUploading(true);
    setUploadedId(null);
    setAssetId(null);
    setPlaybackId(null);
    try {
      const res = await fetch('/api/mux-upload', { method: 'POST' });
      if (!res.ok) throw new Error(`Failed to create upload (${res.status})`);
      const { id, url } = (await res.json()) as { id: string; url: string };

      const put = await fetch(url, {
        method: 'PUT',
        body: blob,
        headers: { 'Content-Type': blob.type || 'video/webm' },
      });
      if (!put.ok) throw new Error(`Upload failed (${put.status})`);

      setUploadedId(id);
      pollForAsset(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {stream ? (
          <button
            onClick={close}
            className="px-4 py-2 font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700"
          >
            Close Camera
          </button>
        ) : (
          <button
            onClick={open}
            className="px-4 py-2 font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            Open Camera
          </button>
        )}

        {stream && !recording && (
          <button
            onClick={startRecording}
            className="px-4 py-2 font-semibold text-white bg-green-600 rounded-lg hover:bg-green-700"
          >
            Start Recording
          </button>
        )}

        {stream && recording && (
          <button
            onClick={stopRecording}
            className="px-4 py-2 font-semibold text-white bg-gray-700 rounded-lg hover:bg-gray-800 flex items-center gap-2"
          >
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            Stop Recording
          </button>
        )}
      </div>

      {error && (
        <div className="p-3 text-sm text-red-500 bg-red-50 border border-red-200 rounded">
          {error}
        </div>
      )}

      {stream && (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full max-w-md rounded-lg border"
        />
      )}

      {recordingUrl && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Last recording</h3>
          <video src={recordingUrl} controls className="w-full max-w-md rounded-lg border" />
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={recordingUrl}
              download="recording.webm"
              className="text-sm text-blue-600 hover:underline"
            >
              Download
            </a>
            <button
              onClick={uploadToMux}
              disabled={uploading}
              className="px-4 py-2 text-sm font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-700 disabled:opacity-50"
            >
              {uploading ? 'Uploading…' : 'Upload to Mux'}
            </button>
            {uploadedId && (
              <span className="text-sm text-green-700">
                Uploaded — upload id: <code>{uploadedId}</code>
              </span>
            )}
          </div>
          {polling && !assetId && (
            <p className="text-sm text-gray-600">Waiting for Mux to process the asset…</p>
          )}
          {assetId && (
            <div className="space-y-2 text-sm text-gray-800">
              <div>
                Asset id: <code>{assetId}</code>
              </div>
              {playbackId && (
                <>
                  <div>
                    Playback id: <code>{playbackId}</code>
                  </div>
                  <MuxPlayer
                    playbackId={playbackId}
                    metadata={{ video_id: assetId, video_title: 'Recording' }}
                    className="w-full max-w-md rounded-lg overflow-hidden"
                  />
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
