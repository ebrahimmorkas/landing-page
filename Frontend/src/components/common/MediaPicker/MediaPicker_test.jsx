import { useEffect, useState } from 'react';
import MediaPicker from './MediaPicker';
import Switch from '../Switch';
import { formatsToAccept, megabytesToBytes } from './acceptUtils';

const TYPES = [
  { type: 'image', label: 'Image', accept: formatsToAccept(['jpg', 'jpeg', 'png', 'webp']), maxSizeBytes: megabytesToBytes(5), hint: 'JPG, PNG or WEBP up to 5 MB' },
  { type: 'video', label: 'Video', accept: formatsToAccept(['mp4', 'webm']), maxSizeBytes: megabytesToBytes(50), hint: 'MP4 or WEBM up to 50 MB' },
];

/**
 * Interactive testing component for MediaPicker (/?preview=components)
 */
const MediaPickerTest = () => {
  const [value, setValue] = useState(null);
  const [withVideo, setWithVideo] = useState(true);
  const [progress, setProgress] = useState(null);

  // Fake upload, to see the progress bar.
  useEffect(() => {
    if (progress === null || progress >= 100) return undefined;
    const timer = setTimeout(() => setProgress((p) => (p + 20 >= 100 ? null : p + 20)), 300);
    return () => clearTimeout(timer);
  }, [progress]);

  return (
    <div className="space-y-3 max-w-md">
      <Switch label="Video allowed" checked={withVideo} onChange={(e) => setWithVideo(e.target.checked)} />
      <MediaPicker
        label="Banner media"
        required
        types={withVideo ? TYPES : TYPES.slice(0, 1)}
        value={value}
        onChange={setValue}
        progress={progress}
      />
      <button type="button" className="text-sm text-blue-600 underline" disabled={!value?.file} onClick={() => setProgress(0)}>
        Simulate upload
      </button>
      <p className="text-xs text-gray-600">
        Value: {value ? `${value.type} · ${value.file ? value.file.name : value.url}` : 'null'}
      </p>
    </div>
  );
};

export default MediaPickerTest;
