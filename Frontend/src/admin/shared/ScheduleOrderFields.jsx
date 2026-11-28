import DateTimePicker from '../../components/common/DateTimePicker';
import InputField from '../../components/common/InputField';
import Switch from '../../components/common/Switch';
import { defaultSwitchHelp } from './scheduleForm';

/**
 * Start / End (IST), Precedence and the Default switch - the fields every
 * ordered-list form has (Announcements, Banners). Used inside a <Form>
 * render function; pass its helpers.
 *
 * @param {Object} props
 * @param {Object} props.values - Form values (startDate, endDate, precedence, isDefault)
 * @param {Function} props.setFieldValue
 * @param {Function} props.handleChange
 * @param {Function} props.handleBlur
 * @param {Function} props.errorFor - (name) => error message to show
 * @param {boolean} props.isEdit
 * @param {number} props.maxPrecedence
 * @param {boolean} props.forceDefault - It becomes the default whatever happens (switch on and locked)
 * @param {boolean} props.isCurrentDefault - It is the default already (switch on and locked)
 * @param {string} props.noun - Lower case singular ('banner')
 * @param {boolean} props.disabled
 */
const ScheduleOrderFields = ({
  values, setFieldValue, handleChange, handleBlur, errorFor, isEdit, maxPrecedence,
  forceDefault = false, isCurrentDefault = false, noun, disabled = false,
}) => (
  <>
    <div className="grid gap-4 sm:grid-cols-2">
      <DateTimePicker
        name="startDate"
        label="Start"
        value={values.startDate}
        onChange={(date) => setFieldValue('startDate', date)}
        error={errorFor('startDate')}
        helperText="Empty = shown straight away"
        disabled={disabled}
      />
      <DateTimePicker
        name="endDate"
        label="End"
        defaultTime="23:59"
        value={values.endDate}
        onChange={(date) => setFieldValue('endDate', date)}
        error={errorFor('endDate')}
        helperText="Empty = never expires"
        disabled={disabled}
      />
    </div>

    <div className="grid gap-4 sm:grid-cols-2">
      <InputField
        name="precedence"
        type="number"
        label="Precedence"
        min={1}
        max={maxPrecedence}
        step={1}
        value={values.precedence}
        onChange={handleChange('precedence')}
        onBlur={handleBlur('precedence')}
        error={errorFor('precedence')}
        placeholder={isEdit ? '' : `${maxPrecedence} (last)`}
        helperText={isEdit ? '1 = shown first' : '1 = shown first. Leave empty to add it at the end.'}
        disabled={disabled}
      />
      <div className="pt-6">
        <Switch
          name="isDefault"
          label={`Default ${noun}`}
          description={defaultSwitchHelp({ forceDefault, isCurrentDefault, noun })}
          checked={forceDefault || values.isDefault}
          disabled={disabled || forceDefault || isCurrentDefault}
          onChange={(e) => setFieldValue('isDefault', e.target.checked)}
        />
      </div>
    </div>
  </>
);

export default ScheduleOrderFields;
