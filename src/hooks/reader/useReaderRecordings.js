import { useCallback, useEffect, useRef, useState } from "react";
import { getRecordingPlayback, listRecordings } from "@/lib/userRecordings";

// The private parent-recorded narration library for a book: this user's
// recordings, the selected recording's per-page audio tracks, and the
// recording studio's open state. Selecting a recording hands playback back to
// the narration engine through onActiveChange (which only restarts when
// something is already playing).
export default function useReaderRecordings({ bookId, userId, onActiveChange }) {
  const [recordings, setRecordings] = useState([]);
  const [activeRecordingId, setActiveRecordingId] = useState("");
  const [recordingTracks, setRecordingTracks] = useState({});
  const [recordingLoading, setRecordingLoading] = useState(false);
  const [showStudio, setShowStudio] = useState(false);
  const activeRecordingRef = useRef(null);
  const recordingTracksRef = useRef({});
  const onActiveChangeRef = useRef(onActiveChange);

  useEffect(() => {
    onActiveChangeRef.current = onActiveChange;
  });

  useEffect(() => {
    recordingTracksRef.current = recordingTracks;
  }, [recordingTracks]);

  // Load the user's private voice recordings for this book (premium perk).
  useEffect(() => {
    if (!userId || !bookId) return;
    let cancelled = false;
    (async () => {
      const list = await listRecordings(bookId);
      if (!cancelled) setRecordings(list || []);
    })();
    return () => { cancelled = true; };
  }, [userId, bookId]);

  const clearActive = useCallback(() => {
    setActiveRecordingId("");
    activeRecordingRef.current = null;
    setRecordingTracks({});
    recordingTracksRef.current = {};
  }, []);

  const selectRecording = useCallback(async (recId) => {
    if (!recId) {
      clearActive();
      onActiveChangeRef.current();
      return;
    }
    setRecordingLoading(true);
    try {
      const data = await getRecordingPlayback(recId);
      const map = {};
      (data?.tracks || []).forEach((t) => {
        if (t.signedUrl) map[t.pageNumber] = t.signedUrl;
      });
      const rec = recordings.find((r) => r.id === recId) || data?.recording || null;
      setActiveRecordingId(recId);
      activeRecordingRef.current = rec;
      setRecordingTracks(map);
      recordingTracksRef.current = map;
      onActiveChangeRef.current();
    } catch {
      clearActive();
    } finally {
      setRecordingLoading(false);
    }
  }, [recordings, clearActive]);

  const onRecordingSaved = useCallback(async (rec) => {
    setShowStudio(false);
    const list = await listRecordings(bookId);
    setRecordings(list || []);
    if (rec?.id) await selectRecording(rec.id);
  }, [bookId, selectRecording]);

  const openStudio = useCallback(() => setShowStudio(true), []);
  const closeStudio = useCallback(() => setShowStudio(false), []);

  return {
    recordings,
    activeRecordingId,
    recordingTracks,
    recordingTracksRef,
    activeRecordingRef,
    recordingLoading,
    showStudio,
    openStudio,
    closeStudio,
    selectRecording,
    onRecordingSaved,
  };
}