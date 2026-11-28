import { useEffect, useRef, useState } from 'react';
import Modal from '../../../components/common/Modal';
import Form from '../../../components/common/Form';
import Button from '../../../components/common/Buttons';
import Alert from '../../../components/common/Alert';
import MediaPicker, { formatsToAccept, megabytesToBytes } from '../../../components/common/MediaPicker';
import { useConfirm } from '../../../components/common/ConfirmDialog';
import { validations } from '../../../utils/validations';
import CountedTitleField from '../../shared/CountedTitleField';
import ScheduleOrderFields from '../../shared/ScheduleOrderFields';
import { confirmScheduleChanges } from '../../shared/orderedListConfirms';
import {
  buildSchedulePayload,
  checkDateOrder,
  getMaxPrecedence,
  scheduleInitialValues,
  scheduleValidationSchema,
} from '../../shared/scheduleForm';
import { BANNER_MEDIA_TYPES, bannerApi } from './bannerApi';

const FORM_ID = 'banner-form';
const TITLE_INPUT_ID = 'banner-title';
const NOUN = ['Banner', 'Banners', 'banner'];

const describeFormats = (formats) => formats.map((format) => format.toUpperCase()).join(', ');

// The MediaPicker tabs: image always; video only when the plan includes it and
// a video banner is left (or this banner already is one).
const buildMediaTypes = (summary, banner) => {
  const types = [
    {
      type: BANNER_MEDIA_TYPES.IMAGE,
      label: 'Image',
      accept: formatsToAccept(summary.image.allowedFormats),
      maxSizeBytes: megabytesToBytes(summary.image.maxSizeMB),
      hint: `${describeFormats(summary.image.allowedFormats)} up to ${summary.image.maxSizeMB} MB`,
    },
  ];
  const isVideoBanner = banner?.mediaType === BANNER_MEDIA_TYPES.VIDEO;
  if (summary.isVideoAllowed && summary.video && (isVideoBanner || summary.videoCount < summary.videosAllowed)) {
    types.push({
      type: BANNER_MEDIA_TYPES.VIDEO,
      label: 'Video',
      accept: formatsToAccept(summary.video.allowedFormats),
      maxSizeBytes: megabytesToBytes(summary.video.maxSizeMB),
      hint: `${describeFormats(summary.video.allowedFormats)} up to ${summary.video.maxSizeMB} MB. Plays on a loop, without sound.`,
    });
  }
  return types;
};

/**
 * Create / edit a banner: title, one image or video, schedule, precedence,
 * default. The chosen file is uploaded only when the banner is saved:
 *   - new banner, or a different kind of media -> upload, then save the banner with it
 *   - same kind on an existing banner          -> the file is replaced in place
 *
 * @param {Object} props
 * @param {Object|null} props.banner - The banner being edited (null = create)
 * @param {Object} props.summary - GET /banners/summary
 * @param {Function} props.onClose
 * @param {Function} props.onSaved - (savedBanner | null, isNew) => void
 */
const BannerFormModal = ({ banner = null, summary, onClose, onSaved }) => {
  const isEdit = !!banner;
  // No default yet (first banner, or the default was deleted) -> this one becomes it.
  const forceDefault = !isEdit && !summary.defaultBanner;
  const maxPrecedence = getMaxPrecedence(summary.usedCount, isEdit);
  const [mediaTypes] = useState(() => buildMediaTypes(summary, banner));
  const [initialValues] = useState(() => ({
    title: banner?.title || '',
    media: banner?.media?.url ? { type: banner.mediaType, url: banner.media.url } : null,
    ...scheduleInitialValues(banner),
  }));
  const [extraErrors, setExtraErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [progress, setProgress] = useState(null);
  const [confirm, confirmDialog] = useConfirm();
  const uploadRef = useRef(null);

  // Closing the form cancels an upload still running.
  useEffect(() => () => uploadRef.current?.abort(), []);

  const validationSchema = {
    title: { required: true, validations: [validations.maxCharacters(summary.titleCharsAllowed)] },
    media: { validations: [(value) => !!value || 'Choose an image or a video'] },
    ...scheduleValidationSchema({ isEdit, initialEndDate: initialValues.endDate, maxPrecedence }),
  };

  // Uploads the chosen file. -> { mediaType, media } to save on the banner, or
  // {} when the file replaced the banner's own upload in place.
  const uploadChosenFile = async (chosen) => {
    uploadRef.current = new AbortController();
    const options = { onProgress: setProgress, signal: uploadRef.current.signal };
    setProgress(0);
    try {
      if (isEdit && chosen.type === banner.mediaType) {
        await bannerApi.replaceMedia(chosen.type, banner.media._id, chosen.file, options);
        return {};
      }
      const uploaded = await bannerApi.uploadMedia(chosen.type, chosen.file, options);
      return { mediaType: chosen.type, media: uploaded._id };
    } finally {
      setProgress(null);
      uploadRef.current = null;
    }
  };

  const handleSubmit = async (values) => {
    setExtraErrors({});
    setFormError('');
    const dateError = checkDateOrder(values);
    if (dateError) {
      setExtraErrors({ endDate: dateError });
      return;
    }

    const payload = buildSchedulePayload(values, initialValues, { isEdit, forceDefault });
    const title = values.title.trim();
    if (!isEdit || title !== initialValues.title) payload.title = title;
    const newFile = values.media?.file ? values.media : null;
    if (isEdit && !newFile && Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    try {
      const proceed = await confirmScheduleChanges({
        confirm,
        previewPrecedence: (precedence) => bannerApi.previewPrecedence({ precedence, bannerId: isEdit ? banner._id : undefined }),
        payload,
        becomesDefault: payload.isDefault === true && !forceDefault && !(isEdit && initialValues.isDefault),
        startDate: values.startDate,
        currentDefault: summary.defaultBanner,
        noun: NOUN,
      });
      if (!proceed) return;

      if (newFile) {
        try {
          Object.assign(payload, await uploadChosenFile(newFile));
        } catch (uploadError) {
          if (uploadError?.name === 'AbortError') return;
          // Size / format problems belong to the media field.
          if (uploadError?.statusCode === 400) setExtraErrors({ media: uploadError.message });
          else throw uploadError;
          return;
        }
      }

      if (isEdit && Object.keys(payload).length === 0) {
        // Only the file changed, and it was replaced in place.
        onSaved(null, false);
        return;
      }
      const saved = isEdit ? await bannerApi.update(banner._id, payload) : await bannerApi.create(payload);
      onSaved(saved, !isEdit);
    } catch (err) {
      if (err?.statusCode === 400 && Array.isArray(err.errors)) {
        setExtraErrors(Object.fromEntries(err.errors.map((e) => [e.field, e.message])));
      } else if (err?.statusCode !== undefined && err.statusCode < 500 && err.statusCode !== 403) {
        setFormError(err.message);
      }
      // 500 / 403 already opened the full-page screen (apiClient).
    }
  };

  const isUploading = progress !== null;

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={isEdit ? 'Edit banner' : 'New banner'}
      size="xl"
      closeOnOverlayClick={false}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} loading={isUploading}>
            {isUploading ? 'Uploading…' : isEdit ? 'Save changes' : 'Create banner'}
          </Button>
        </div>
      }
    >
      {formError && (
        <Alert variant="error" className="mb-4">
          {formError}
        </Alert>
      )}
      <Form id={FORM_ID} initialValues={initialValues} validationSchema={validationSchema} onSubmit={handleSubmit}>
        {({ values, errors, touched, submitAttempted, setFieldValue, handleChange, handleBlur }) => {
          const errorFor = (name) => extraErrors[name] || ((touched[name] || submitAttempted) && errors[name]) || '';

          return (
            <>
              <CountedTitleField
                id={TITLE_INPUT_ID}
                value={values.title}
                onChange={(title) => setFieldValue('title', title)}
                onBlur={handleBlur('title')}
                error={errorFor('title')}
                maxChars={summary.titleCharsAllowed}
                placeholder="e.g. Festive collection is here ✨"
                disabled={isUploading}
              />

              <MediaPicker
                label="Image or video"
                required
                types={mediaTypes}
                value={values.media}
                onChange={(media) => {
                  setExtraErrors((prev) => ({ ...prev, media: '' }));
                  setFieldValue('media', media);
                }}
                error={errorFor('media')}
                progress={progress}
                disabled={isUploading}
              />

              <ScheduleOrderFields
                values={values}
                setFieldValue={setFieldValue}
                handleChange={handleChange}
                handleBlur={handleBlur}
                errorFor={errorFor}
                isEdit={isEdit}
                maxPrecedence={maxPrecedence}
                forceDefault={forceDefault}
                isCurrentDefault={isEdit && initialValues.isDefault}
                noun="banner"
                disabled={isUploading}
              />
            </>
          );
        }}
      </Form>
      {confirmDialog}
    </Modal>
  );
};

export default BannerFormModal;
