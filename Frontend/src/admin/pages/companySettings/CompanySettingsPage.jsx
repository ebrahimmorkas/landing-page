import { useEffect, useRef, useState } from 'react';
import Form from '../../../components/common/Form';
import InputField from '../../../components/common/InputField';
import TextArea from '../../../components/common/TextArea';
import Switch from '../../../components/common/Switch';
import Button from '../../../components/common/Buttons';
import Alert from '../../../components/common/Alert';
import Skeleton from '../../../components/common/Skeleton';
import MediaPicker, { formatsToAccept, megabytesToBytes } from '../../../components/common/MediaPicker';
import { useToast } from '../../../components/common/Toast';
import { validations } from '../../../utils/validations';
import { useAuth } from '../../auth/useAuth';
import { ACTIONS, MODULE_CODES } from '../../constants';
import { COMPANY_SETTINGS_LIMITS as LIMITS, SOCIAL_NETWORKS, companySettingsApi } from './companySettingsApi';

const FORM_ID = 'company-settings-form';
const CONTACT_FIELDS = ['phone', 'email', 'whatsapp', 'address', 'openingHours', 'copyrightText'];
const PHONE_PATTERN = /^\+?[0-9]{7,15}$/;

const phoneRule = (value) => !value || PHONE_PATTERN.test(value.trim()) || 'Use 7-15 digits, optionally starting with +';
const httpsRule = (value) => {
  if (!value) return true;
  try {
    return new URL(value.trim()).protocol === 'https:' || 'The link must start with https://';
  } catch {
    return 'Enter the full address, e.g. https://instagram.com/yourpage';
  }
};

const toFormValues = (settings) => ({
  companyName: settings?.companyName || '',
  logo: settings?.companyLogo?.url ? { type: 'image', url: settings.companyLogo.url, _id: settings.companyLogo._id } : null,
  showAnnouncements: settings?.showAnnouncements ?? true,
  showBanners: settings?.showBanners ?? true,
  ...Object.fromEntries(CONTACT_FIELDS.map((field) => [field, settings?.[field] || ''])),
  ...Object.fromEntries(SOCIAL_NETWORKS.map(({ key }) => [key, settings?.socialLinks?.[key] || ''])),
});

// Empty text -> null (the backend clears the field).
const clean = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);

/**
 * Company Settings: name and logo (navbar, sidebar, footer), contact details
 * and social links (footer, contact page), and the vendor's switches for
 * announcements and banners. Creates the settings on the first save.
 */
const CompanySettingsPage = () => {
  const { can } = useAuth();
  const toast = useToast();
  const [state, setState] = useState({ status: 'loading', settings: null, summary: null });
  const [extraErrors, setExtraErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [progress, setProgress] = useState(null);
  const uploadRef = useRef(null);

  const isNew = state.status === 'ready' && !state.settings;
  const canSave = can(MODULE_CODES.COMPANY_SETTINGS, isNew ? ACTIONS.CREATE : ACTIONS.UPDATE);

  useEffect(() => {
    let isCurrent = true;
    Promise.all([
      companySettingsApi.getSummary(),
      companySettingsApi.get().catch((err) => {
        if (err?.statusCode === 404) return null;
        throw err;
      }),
    ]).then(
      ([summary, settings]) => isCurrent && setState({ status: 'ready', settings, summary }),
      () => isCurrent && setState({ status: 'error', settings: null, summary: null }),
    );
    return () => {
      isCurrent = false;
      uploadRef.current?.abort();
    };
  }, []);

  if (state.status === 'loading') return <Skeleton height={480} />;
  if (state.status === 'error') return <Alert variant="error">Company settings could not be loaded. Reload the page to try again.</Alert>;

  const { summary, settings } = state;
  const initialValues = toFormValues(settings);
  const logoType = {
    type: 'image',
    label: 'Image',
    accept: formatsToAccept(summary.logo.allowedFormats),
    maxSizeBytes: megabytesToBytes(summary.logo.maxSizeMB),
    hint: `${summary.logo.allowedFormats.map((f) => f.toUpperCase()).join(', ')} up to ${summary.logo.maxSizeMB} MB`,
  };

  const validationSchema = {
    companyName: { required: true, validations: [validations.maxCharacters(LIMITS.COMPANY_NAME_MAX)] },
    phone: { validations: [phoneRule] },
    whatsapp: { validations: [phoneRule] },
    email: { validations: [validations.email] },
    address: { validations: [validations.maxCharacters(LIMITS.ADDRESS_MAX)] },
    openingHours: { validations: [validations.maxCharacters(LIMITS.OPENING_HOURS_MAX)] },
    copyrightText: { validations: [validations.maxCharacters(LIMITS.COPYRIGHT_MAX)] },
    ...Object.fromEntries(SOCIAL_NETWORKS.map(({ key }) => [key, { validations: [httpsRule] }])),
  };

  // Only what changed is sent on update (the whole socialLinks object if any link changed).
  const buildPayload = (values) => {
    const payload = {};
    const isChanged = (field) => isNew || (values[field] ?? '') !== (initialValues[field] ?? '');
    if (isChanged('companyName')) payload.companyName = values.companyName.trim();
    ['showAnnouncements', 'showBanners'].forEach((field) => {
      if (isChanged(field)) payload[field] = values[field];
    });
    CONTACT_FIELDS.forEach((field) => {
      if (isChanged(field)) payload[field] = clean(values[field]);
    });
    if (SOCIAL_NETWORKS.some(({ key }) => isChanged(key))) {
      payload.socialLinks = Object.fromEntries(SOCIAL_NETWORKS.map(({ key }) => [key, clean(values[key])]));
    }
    if (!values.logo && initialValues.logo) payload.companyLogo = null;
    return payload;
  };

  const uploadLogo = async (file) => {
    uploadRef.current = new AbortController();
    setProgress(0);
    try {
      const uploaded = await companySettingsApi.uploadLogo(file, { onProgress: setProgress, signal: uploadRef.current.signal });
      return uploaded._id;
    } finally {
      setProgress(null);
      uploadRef.current = null;
    }
  };

  const handleSubmit = async (values) => {
    setExtraErrors({});
    setFormError('');
    const payload = buildPayload(values);
    try {
      if (values.logo?.file) {
        try {
          payload.companyLogo = await uploadLogo(values.logo.file);
        } catch (uploadError) {
          if (uploadError?.name === 'AbortError') return;
          if (uploadError?.statusCode === 400) {
            setExtraErrors({ logo: uploadError.message });
            return;
          }
          throw uploadError;
        }
      }
      if (!isNew && Object.keys(payload).length === 0) {
        toast.info('Nothing to save - no changes.');
        return;
      }
      const saved = isNew ? await companySettingsApi.create(payload) : await companySettingsApi.update(payload);
      setState((prev) => ({ ...prev, settings: saved }));
      toast.success(isNew ? 'Company settings created' : 'Company settings saved');
    } catch (err) {
      if (err?.statusCode === 400 && Array.isArray(err.errors)) {
        // socialLinks.instagram -> instagram
        setExtraErrors(Object.fromEntries(err.errors.map((e) => [e.field.replace(/^socialLinks\./, ''), e.message])));
      } else if (err?.statusCode !== undefined && err.statusCode < 500 && err.statusCode !== 403) {
        setFormError(err.message);
      }
    }
  };

  const isUploading = progress !== null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Company Settings</h1>
        <p className="text-sm text-gray-600">Your company details as your website shows them in the navbar, sidebar, footer and contact page.</p>
      </div>

      {isNew && (
        <Alert variant="info" title="Set up your company">
          Your website shows your company name and logo once these settings are saved.
        </Alert>
      )}
      {!canSave && <Alert variant="warning">You can view these settings, but your role doesn&apos;t allow changing them.</Alert>}
      {formError && <Alert variant="error">{formError}</Alert>}

      {/* key: the form starts again from the saved values after each save. */}
      <Form
        key={settings?.updatedAt || 'new'}
        id={FORM_ID}
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={handleSubmit}
      >
        {({ values, errors, touched, submitAttempted, isSubmitting, setFieldValue, handleChange, handleBlur }) => {
          const errorFor = (name) => extraErrors[name] || ((touched[name] || submitAttempted) && errors[name]) || '';
          const disabled = !canSave || isUploading || isSubmitting;
          const text = (name, label, props = {}) => (
            <InputField
              id={`cs-${name}`}
              name={name}
              label={label}
              value={values[name]}
              onChange={handleChange(name)}
              onBlur={handleBlur(name)}
              error={errorFor(name)}
              disabled={disabled}
              {...props}
            />
          );

          return (
            <>
              <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
                <h2 className="text-base font-semibold text-gray-900">Company</h2>
                {text('companyName', 'Company name', { required: true, placeholder: 'e.g. Acme Interiors' })}
                <MediaPicker
                  label="Logo"
                  types={[logoType]}
                  value={values.logo}
                  onChange={(logo) => {
                    setExtraErrors((prev) => ({ ...prev, logo: '' }));
                    setFieldValue('logo', logo);
                  }}
                  error={errorFor('logo')}
                  helperText="Shown next to your company name. A transparent PNG or WebP looks best."
                  progress={progress}
                  previewHeight={120}
                  disabled={disabled}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Switch
                    label="Show announcements"
                    description="Your announcements appear on the website (when your plan includes them)."
                    checked={values.showAnnouncements}
                    onChange={(e) => setFieldValue('showAnnouncements', e.target.checked)}
                    disabled={disabled}
                  />
                  <Switch
                    label="Show banners"
                    description="Your banners appear on the website (when your plan includes them)."
                    checked={values.showBanners}
                    onChange={(e) => setFieldValue('showBanners', e.target.checked)}
                    disabled={disabled}
                  />
                </div>
              </section>

              <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Contact details</h2>
                  <p className="text-sm text-gray-600">All optional. Empty ones are not shown on the website.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {text('phone', 'Phone', { type: 'tel', placeholder: '+971500000000' })}
                  {text('whatsapp', 'WhatsApp', { type: 'tel', placeholder: '+971500000000', helperText: 'Visitors can message you with one tap.' })}
                  {text('email', 'Email', { type: 'email', placeholder: 'hello@yourcompany.com' })}
                  {text('openingHours', 'Opening hours', { placeholder: 'Mon-Sat 9:00-18:00' })}
                </div>
                <TextArea
                  id="cs-address"
                  name="address"
                  label="Address"
                  rows={2}
                  value={values.address}
                  onChange={handleChange('address')}
                  onBlur={handleBlur('address')}
                  error={errorFor('address')}
                  maxLength={LIMITS.ADDRESS_MAX}
                  showCharCount
                  disabled={disabled}
                />
                {text('copyrightText', 'Copyright text', {
                  placeholder: `© ${new Date().getFullYear()} ${values.companyName || 'Your company'}`,
                  helperText: 'Shown at the bottom of every page. Empty = the line in the placeholder.',
                })}
              </section>

              <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
                <div>
                  <h2 className="text-base font-semibold text-gray-900">Social links</h2>
                  <p className="text-sm text-gray-600">Shown as icons in the footer.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {SOCIAL_NETWORKS.map(({ key, label, placeholder }) => text(key, label, { type: 'url', placeholder }))}
                </div>
              </section>

              {canSave && (
                <div className="flex justify-end">
                  <Button type="submit" form={FORM_ID} loading={isUploading || isSubmitting}>
                    {isUploading ? 'Uploading…' : isNew ? 'Create settings' : 'Save changes'}
                  </Button>
                </div>
              )}
            </>
          );
        }}
      </Form>
    </div>
  );
};

export default CompanySettingsPage;
