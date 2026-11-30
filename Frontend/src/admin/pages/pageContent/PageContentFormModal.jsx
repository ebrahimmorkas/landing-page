import { useEffect, useRef, useState } from 'react';
import Modal from '../../../components/common/Modal';
import InputField from '../../../components/common/InputField';
import TextArea from '../../../components/common/TextArea';
import Button from '../../../components/common/Buttons';
import Alert from '../../../components/common/Alert';
import Skeleton from '../../../components/common/Skeleton';
import MediaPicker, { formatsToAccept, megabytesToBytes } from '../../../components/common/MediaPicker';
import { countCharacters } from '../../../utils/text';
import { CONTENT_FIELDS, COMPONENT_DESCRIPTIONS, LINK_LABEL_MAX, emptyValue } from './contentFields';
import { pageContentApi } from './pageContentApi';
import LinkEditor from './LinkEditor';

const INTERNAL_LINK_PATTERN = /^(\/([a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*)?)?(#[a-zA-Z][a-zA-Z0-9_-]{0,49})?$/;
const EXTERNAL_LINK_PATTERN = /^(https?:\/\/[^\s]+|mailto:[^\s]+|tel:[+0-9][0-9 ()-]*)$/i;
const NEW_LINK = Object.freeze({ label: '', href: '', newTab: false });

// Saved data -> form values (every field present).
const toFormValues = (fields, data) =>
  Object.fromEntries(fields.map(({ name, type }) => {
    const saved = data?.[name];
    if (type === 'image') return [name, saved?.url ? { type: 'image', url: saved.url, _id: saved._id } : null];
    if (type === 'links') return [name, Array.isArray(saved) ? saved.map((link) => ({ ...NEW_LINK, ...link })) : []];
    if (type === 'link') return [name, saved ? { ...NEW_LINK, ...saved } : null];
    return [name, saved ?? emptyValue(type)];
  }));

const checkLink = (link, key, errors) => {
  const label = (link.label || '').trim();
  const href = (link.href || '').trim();
  if (!label) errors[`${key}.label`] = 'Enter the button text';
  else if (countCharacters(label) > LINK_LABEL_MAX) errors[`${key}.label`] = `At most ${LINK_LABEL_MAX} characters`;
  if (!href) errors[`${key}.href`] = 'Choose where the button goes';
  else if (!(href.length > 0 && INTERNAL_LINK_PATTERN.test(href)) && !EXTERNAL_LINK_PATTERN.test(href)) {
    errors[`${key}.href`] = 'Use a page of your website (e.g. /about#team) or a full address (https://…, mailto:…, tel:…)';
  }
};

const isEmpty = (value) => value === null || value === undefined || (typeof value === 'string' ? !value.trim() : Array.isArray(value) && value.length === 0);

// Same rules as the backend (only the fields this section shows); messages
// keyed like the backend's field paths. '' = form-level error.
const validate = (fields, values, requiredFields) => {
  const errors = {};
  if (fields.every(({ name }) => isEmpty(values[name]))) errors[''] = 'Fill in at least one field.';
  fields.forEach(({ name, type, max }) => {
    const required = requiredFields.includes(name);
    const value = values[name];
    if (type === 'text' || type === 'textarea') {
      const text = (value || '').trim();
      if (required && !text) errors[name] = 'This field is required';
      else if (max && countCharacters(text) > max) errors[name] = `At most ${max} characters (currently ${countCharacters(text)})`;
    }
    if (type === 'link' && value) checkLink(value, name, errors);
    if (type === 'links') value.forEach((link, index) => checkLink(link, `${name}.${index}`, errors));
  });
  return errors;
};

const trimLink = (link) => ({ label: link.label.trim(), href: link.href.trim(), newTab: !!link.newTab });

/**
 * Fill in one section of the website (a Hero, Card, Sidebar... of the
 * vendor's layout). The form is built from CONTENT_FIELDS. Chosen images are
 * uploaded when the content is saved.
 *
 * @param {Object} props
 * @param {Object} props.node - { nodeId, component, pageTitle } from the list
 * @param {Object} props.limits - { image: { maxSizeMB, allowedFormats }, pages: [{ path, title }] }
 * @param {boolean} props.canSave
 * @param {Function} props.onClose
 * @param {Function} props.onSaved - (savedContent) => void
 */
const PageContentFormModal = ({ node, limits, canSave, onClose, onSaved }) => {
  // Every field is loaded and sent back (a field the design doesn't show
  // keeps its value); only the ones the design shows are on the form.
  const allFields = CONTENT_FIELDS[node.component] || [];
  const fields = node.fields ? allFields.filter(({ name }) => node.fields.includes(name)) : allFields;
  const requiredFields = node.requiredFields || [];
  const [values, setValues] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [progress, setProgress] = useState(null);
  const uploadRef = useRef(null);

  useEffect(() => {
    let isCurrent = true;
    pageContentApi.get(node.nodeId).then(
      (content) => isCurrent && setValues(toFormValues(allFields, content.data)),
      (err) => isCurrent && setLoadError(err?.message || 'This section could not be loaded.'),
    );
    return () => {
      isCurrent = false;
      uploadRef.current?.abort();
    };
    // fields depend only on node.component
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node.nodeId]);

  const setValue = (name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([key]) => key !== name && !key.startsWith(`${name}.`))));
  };

  const imageType = {
    type: 'image',
    label: 'Image',
    accept: formatsToAccept(limits.image.allowedFormats),
    maxSizeBytes: megabytesToBytes(limits.image.maxSizeMB),
    hint: `${limits.image.allowedFormats.map((f) => f.toUpperCase()).join(', ')} up to ${limits.image.maxSizeMB} MB`,
  };

  // The image's id: uploads a newly chosen file first.
  const resolveImage = async (value) => {
    if (!value) return null;
    if (!value.file) return value._id || null;
    uploadRef.current = new AbortController();
    setProgress(0);
    try {
      const uploaded = await pageContentApi.uploadImage(value.file, { onProgress: setProgress, signal: uploadRef.current.signal });
      return uploaded._id;
    } finally {
      setProgress(null);
      uploadRef.current = null;
    }
  };

  const handleSave = async () => {
    setFormError('');
    const { '': formLevelError, ...nextErrors } = validate(fields, values, requiredFields);
    setErrors(nextErrors);
    if (formLevelError) setFormError(formLevelError);
    if (formLevelError || Object.keys(nextErrors).length > 0) return;

    setIsSaving(true);
    try {
      const data = {};
      for (const { name, type } of allFields) {
        const value = values[name];
        if (type === 'image') {
          try {
            data[name] = await resolveImage(value);
          } catch (uploadError) {
            if (uploadError?.name === 'AbortError') return;
            if (uploadError?.statusCode === 400) {
              setErrors({ [name]: uploadError.message });
              return;
            }
            throw uploadError;
          }
        } else if (type === 'links') data[name] = value.map(trimLink);
        else if (type === 'link') data[name] = value ? trimLink(value) : null;
        else data[name] = (value || '').trim();
      }
      const saved = await pageContentApi.save(node.nodeId, node.component, data);
      onSaved(saved);
    } catch (err) {
      if (err?.statusCode === 400 && Array.isArray(err.errors)) {
        setErrors(Object.fromEntries(err.errors.map((e) => [e.field.replace(/^data\./, ''), e.message])));
      } else if (err?.statusCode !== undefined && err.statusCode < 500 && err.statusCode !== 403) {
        setFormError(err.message);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const disabled = !canSave || isSaving;
  const linkErrors = (key) => ({ label: errors[`${key}.label`], href: errors[`${key}.href`] });

  const renderField = ({ name, type, label, max, placeholder, helperText }) => {
    const required = requiredFields.includes(name);
    const id = `pc-${node.nodeId}-${name}`;
    const value = values[name];
    switch (type) {
      case 'text':
        return (
          <InputField key={name} id={id} label={label} required={required} value={value} placeholder={placeholder}
            helperText={helperText} error={errors[name] || ''} disabled={disabled} onChange={(e) => setValue(name, e.target.value)} />
        );
      case 'textarea':
        return (
          <TextArea key={name} id={id} label={label} required={required} value={value} rows={3} maxLength={max} showCharCount
            helperText={helperText} error={errors[name] || ''} disabled={disabled} onChange={(e) => setValue(name, e.target.value)} />
        );
      case 'image':
        return (
          <MediaPicker key={name} label={label} types={[imageType]} value={value} helperText={helperText}
            error={errors[name] || ''} progress={progress} previewHeight={160} disabled={disabled}
            onChange={(image) => setValue(name, image)} />
        );
      case 'link':
        return (
          <div key={name} className="space-y-2">
            <p className="text-sm font-medium text-gray-700">{label}</p>
            {value ? (
              <LinkEditor idPrefix={id} value={value} pages={limits.pages} errors={linkErrors(name)} disabled={disabled}
                onChange={(link) => setValue(name, link)} onRemove={() => setValue(name, null)} />
            ) : (
              <Button variant="outline" size="sm" disabled={disabled} onClick={() => setValue(name, { ...NEW_LINK })}>
                + Add a button
              </Button>
            )}
          </div>
        );
      case 'links':
        return (
          <div key={name} className="space-y-2">
            <p className="text-sm font-medium text-gray-700">
              {label} <span className="font-normal text-gray-500">(up to {max})</span>
            </p>
            {value.map((link, index) => (
              <LinkEditor
                // eslint-disable-next-line react/no-array-index-key
                key={index}
                idPrefix={`${id}-${index}`}
                value={link}
                pages={limits.pages}
                errors={linkErrors(`${name}.${index}`)}
                disabled={disabled}
                onChange={(next) => setValue(name, value.map((item, position) => (position === index ? next : item)))}
                onRemove={() => setValue(name, value.filter((_, position) => position !== index))}
              />
            ))}
            {value.length < max && (
              <Button variant="outline" size="sm" disabled={disabled} onClick={() => setValue(name, [...value, { ...NEW_LINK }])}>
                + Add a button
              </Button>
            )}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`${node.component}: ${node.nodeId}`}
      size="xl"
      closeOnOverlayClick={false}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {canSave ? 'Cancel' : 'Close'}
          </Button>
          {canSave && (
            <Button onClick={handleSave} loading={isSaving} disabled={!values}>
              {progress !== null ? 'Uploading…' : 'Save'}
            </Button>
          )}
        </div>
      }
    >
      <p className="mb-4 text-sm text-gray-600">
        {COMPONENT_DESCRIPTIONS[node.component]} Shown on: <strong>{node.pageTitle}</strong>.
      </p>
      {formError && (
        <Alert variant="error" className="mb-4">
          {formError}
        </Alert>
      )}
      {loadError && <Alert variant="error">{loadError}</Alert>}
      {!values && !loadError && <Skeleton height={240} />}
      {values && <div className="space-y-5">{fields.map(renderField)}</div>}
    </Modal>
  );
};

export default PageContentFormModal;
