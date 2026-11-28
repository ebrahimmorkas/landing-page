import { useState } from 'react';
import Modal from '../../../components/common/Modal';
import Form from '../../../components/common/Form';
import Button from '../../../components/common/Buttons';
import HtmlEditor from '../../../components/common/HtmlEditor';
import Alert from '../../../components/common/Alert';
import { useConfirm } from '../../../components/common/ConfirmDialog';
import { validations } from '../../../utils/validations';
import { countVisibleCharacters } from '../../../utils/text';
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
import { announcementApi } from './announcementApi';

const FORM_ID = 'announcement-form';
const TITLE_INPUT_ID = 'announcement-title';
const NOUN = ['Announcement', 'Announcements', 'announcement'];

/**
 * Create / edit an announcement. Before saving it asks for confirmation when
 * the precedence is already taken (the others shift) and when an announcement
 * with a future start becomes the default.
 *
 * @param {Object} props
 * @param {Object|null} props.announcement - The announcement being edited (null = create)
 * @param {Object} props.summary - GET /announcements/summary (limits, usage, current default)
 * @param {Function} props.onClose
 * @param {Function} props.onSaved - (savedAnnouncement, isNew) => void
 */
const AnnouncementFormModal = ({ announcement = null, summary, onClose, onSaved }) => {
  const isEdit = !!announcement;
  const isFirst = !isEdit && summary.usedCount === 0;
  const maxPrecedence = getMaxPrecedence(summary.usedCount, isEdit);
  const [initialValues] = useState(() => ({
    title: announcement?.title || '',
    content: announcement?.content || '',
    ...scheduleInitialValues(announcement),
  }));
  const [extraErrors, setExtraErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [confirm, confirmDialog] = useConfirm();

  const validationSchema = {
    title: { required: true, validations: [validations.maxCharacters(summary.titleCharsAllowed)] },
    content: {
      required: true,
      validations: [validations.hasVisibleText('Content is required'), validations.maxVisibleCharacters(summary.contentCharsAllowed)],
    },
    ...scheduleValidationSchema({ isEdit, initialEndDate: initialValues.endDate, maxPrecedence }),
  };

  const buildPayload = (values) => {
    const payload = buildSchedulePayload(values, initialValues, { isEdit, forceDefault: isFirst });
    const title = values.title.trim();
    const content = values.content.trim();
    if (!isEdit || title !== initialValues.title) payload.title = title;
    if (!isEdit || content !== initialValues.content.trim()) payload.content = content;
    return payload;
  };

  const handleSubmit = async (values) => {
    setExtraErrors({});
    setFormError('');
    const dateError = checkDateOrder(values);
    if (dateError) {
      setExtraErrors({ endDate: dateError });
      return;
    }

    const payload = buildPayload(values);
    if (isEdit && Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    try {
      const proceed = await confirmScheduleChanges({
        confirm,
        previewPrecedence: (precedence) =>
          announcementApi.previewPrecedence({ precedence, announcementId: isEdit ? announcement._id : undefined }),
        payload,
        becomesDefault: payload.isDefault === true && !isFirst && !(isEdit && initialValues.isDefault),
        startDate: values.startDate,
        currentDefault: summary.defaultAnnouncement,
        noun: NOUN,
      });
      if (!proceed) return;

      const saved = isEdit ? await announcementApi.update(announcement._id, payload) : await announcementApi.create(payload);
      onSaved(saved, !isEdit);
    } catch (err) {
      if (err?.statusCode === 400 && Array.isArray(err.errors)) {
        setExtraErrors(Object.fromEntries(err.errors.map((e) => [e.field, e.message])));
      } else if (err?.statusCode && err.statusCode < 500 && err.statusCode !== 403) {
        setFormError(err.message);
      }
      // 500 / 403 already opened the full-page screen (apiClient).
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={isEdit ? 'Edit announcement' : 'New announcement'}
      size="xl"
      closeOnOverlayClick={false}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID}>
            {isEdit ? 'Save changes' : 'Create announcement'}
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
          const contentCount = countVisibleCharacters(values.content);

          return (
            <>
              <CountedTitleField
                id={TITLE_INPUT_ID}
                value={values.title}
                onChange={(title) => setFieldValue('title', title)}
                onBlur={handleBlur('title')}
                error={errorFor('title')}
                maxChars={summary.titleCharsAllowed}
                placeholder="e.g. Diwali sale starts today 🎉"
              />

              <HtmlEditor
                name="content"
                label="Content"
                required
                allowEmojis
                rows={8}
                previewHeight="220px"
                value={values.content}
                onChange={(html) => setFieldValue('content', html)}
                onBlur={handleBlur('content')}
                error={errorFor('content')}
                helperText={`${contentCount}/${summary.contentCharsAllowed} characters (formatting is not counted)`}
                placeholder="<p>What do you want to tell your visitors?</p>"
              />

              <ScheduleOrderFields
                values={values}
                setFieldValue={setFieldValue}
                handleChange={handleChange}
                handleBlur={handleBlur}
                errorFor={errorFor}
                isEdit={isEdit}
                maxPrecedence={maxPrecedence}
                forceDefault={isFirst}
                isCurrentDefault={isEdit && initialValues.isDefault}
                noun="announcement"
              />
            </>
          );
        }}
      </Form>
      {confirmDialog}
    </Modal>
  );
};

export default AnnouncementFormModal;
