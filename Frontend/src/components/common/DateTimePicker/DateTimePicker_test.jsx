import React, { useState } from 'react';
import DateTimePicker from './DateTimePicker';
import { formatDateTime } from '../../../utils/dateTime';

/**
 * Interactive testing component for DateTimePicker (/?preview=components)
 */
const DateTimePickerTest = () => {
  const [value, setValue] = useState(null);
  const [utcValue, setUtcValue] = useState(() => new Date());

  return (
    <div className="space-y-6 max-w-md">
      <div>
        <DateTimePicker name="demoIst" label="Starts at" value={value} onChange={setValue} helperText="Leave empty for no start" />
        <p className="mt-2 text-xs text-gray-600">
          Shown: {value ? formatDateTime(value) : '—'} · Sent to the backend: {value ? value.toISOString() : 'null'}
        </p>
      </div>
      <div>
        <DateTimePicker name="demoUtc" label="Same moment in UTC" timeZone="UTC" zoneLabel="UTC" value={utcValue} onChange={setUtcValue} clearable={false} />
      </div>
    </div>
  );
};

export default DateTimePickerTest;
