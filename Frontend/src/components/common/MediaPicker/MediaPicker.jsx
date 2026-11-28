import { useEffect, useMemo, useState } from 'react';
import FileUpload from '../FileUpload';
import Tabs from '../Tabs';
import Button from '../Buttons';
import ProgressBar from '../ProgressBar';
import { cx } from '../shared/styleProps';
import { matchesAccept } from './acceptUtils';

/**
 * Pick ONE image or video (or any other kind listed in `types`), with a
 * preview. Doesn't upload anything itself: `onChange` hands back the chosen
 * File and the caller uploads it when the form is saved (pass `progress` to
 * show the upload). An existing upload is shown from its url.
 *
 * value:
 *   null                    - nothing chosen
 *   { type, url }           - an existing upload (e.g. when editing)
 *   { type, file }          - a new file chosen here (not uploaded yet)
 *
 * @param {Object} props - Component properties
 * @param {Array} props.types - The kinds that may be chosen, one tab each:
 *   [{ type: 'image' | 'video' | ..., label, accept ('.jpg,.png' / 'image/*'), maxSizeBytes, hint }]
 *   A kind is rendered as an <img> when type is 'image', a <video> when 'video'.
 * @param {Object|null} props.value - See above (controlled)
 * @param {Function} props.onChange - (value | null) => void
 * @param {string} props.label - Label text
 * @param {boolean} props.required - Show the required mark
 * @param {string} props.error - Error message to display
 * @param {string} props.helperText - Helper text below the field
 * @param {boolean} props.disabled - Disable choosing / removing
 * @param {number|null} props.progress - Upload progress 0-100 (shows a progress bar); null = not uploading
 * @param {string|number} props.previewHeight - Height of the preview (default 200)
 * @param {string} props.className - Additional CSS classes for the wrapper
 */
const MediaPicker = ({
  types = [],
  value = null,
  onChange,
  label = '',
  required = false,
  error = '',
  helperText = '',
  disabled = false,
  progress = null,
  previewHeight = 200,
  className = '',
}) => {
  const [pickedType, setPickedType] = useState(null);
  const [fileError, setFileError] = useState('');
  // Remounts the dropzone after a pick, so it starts empty next time.
  const [dropzoneKey, setDropzoneKey] = useState(0);

  // The tab shown: the current value's kind, else the last one clicked, else the first.
  const activeType = value?.type || pickedType || types[0]?.type;
  const activeConfig = types.find((t) => t.type === activeType) || types[0];

  const previewUrl = useMemo(() => (value?.file ? URL.createObjectURL(value.file) : value?.url || null), [value]);
  useEffect(
    () => () => {
      if (value?.file && previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [value, previewUrl],
  );

  const handleFiles = (files) => {
    const file = files[0];
    if (!file) return;
    if (activeConfig?.accept && !matchesAccept(file, activeConfig.accept)) {
      setFileError(`This file type can't be used here. Allowed: ${activeConfig.accept.replaceAll(',', ', ')}`);
      setDropzoneKey((k) => k + 1);
      return;
    }
    setFileError('');
    onChange?.({ type: activeConfig.type, file });
  };

  const remove = () => {
    setFileError('');
    setDropzoneKey((k) => k + 1);
    onChange?.(null);
  };

  const shownError = error || fileError;
  const isUploading = progress !== null && progress !== undefined;
  const height = typeof previewHeight === 'number' ? `${previewHeight}px` : previewHeight;

  return (
    <div className={cx('w-full', className)}>
      {label && (
        <p className="block text-sm font-medium text-gray-700 mb-1">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </p>
      )}

      {types.length > 1 && !previewUrl && (
        <Tabs
          items={types.map((t) => ({ key: t.type, label: t.label, disabled }))}
          value={activeType}
          onChange={(type) => {
            setPickedType(type);
            setFileError('');
          }}
          variant="pills"
          size="sm"
          className="mb-2"
        />
      )}

      {previewUrl ? (
        <div className={cx('rounded-lg border bg-gray-50 p-2', shownError ? 'border-red-400' : 'border-gray-200')}>
          <div className="flex items-center justify-center overflow-hidden rounded bg-gray-900/5" style={{ height }}>
            {activeType === 'video' ? (
              <video src={previewUrl} className="max-h-full max-w-full" controls muted playsInline preload="metadata" />
            ) : (
              <img src={previewUrl} alt="" className="max-h-full max-w-full object-contain" />
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 truncate text-xs text-gray-600">
              {activeConfig?.label}
              {value?.file ? ` · ${value.file.name}` : ''}
            </p>
            <Button variant="outline" size="xs" onClick={remove} disabled={disabled || isUploading}>
              {value?.file ? 'Remove' : 'Change'}
            </Button>
          </div>
          {isUploading && <ProgressBar value={progress} max={100} size="sm" showLabel label="Uploading" className="mt-2" />}
        </div>
      ) : (
        <FileUpload
          key={`${activeType}-${dropzoneKey}`}
          accept={activeConfig?.accept}
          maxSize={activeConfig?.maxSizeBytes}
          maxFiles={1}
          disabled={disabled}
          onFilesSelected={handleFiles}
          error={shownError}
          actionText={`Choose ${activeConfig?.label?.toLowerCase() || 'a file'}`}
        />
      )}

      {previewUrl && shownError && (
        <p className="mt-1 text-sm text-red-600" role="alert">
          {shownError}
        </p>
      )}
      {!shownError && (helperText || activeConfig?.hint) && (
        <p className="mt-1 text-xs text-gray-500">{helperText || activeConfig.hint}</p>
      )}
    </div>
  );
};

export default MediaPicker;
