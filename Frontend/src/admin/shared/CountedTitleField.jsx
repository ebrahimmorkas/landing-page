import InputField from '../../components/common/InputField';
import EmojiPicker, { insertAtCursor, placeCursor } from '../../components/common/EmojiPicker';
import { countCharacters } from '../../utils/text';

/**
 * A plain-text title with an emoji picker and a "12/300 characters" counter
 * (an emoji counts as one character, as the backend counts it).
 *
 * @param {Object} props
 * @param {string} props.id - Input id (also used to insert emojis at the cursor)
 * @param {string} props.value
 * @param {Function} props.onChange - (value: string) => void
 * @param {Function} props.onBlur
 * @param {string} props.error
 * @param {number} props.maxChars - Allowed characters (from the module summary)
 * @param {string} props.label
 * @param {string} props.placeholder
 * @param {boolean} props.disabled
 */
const CountedTitleField = ({ id, value, onChange, onBlur, error, maxChars, label = 'Title', placeholder = '', disabled = false }) => {
  const count = countCharacters(value);

  const insertEmoji = (emoji) => {
    const input = document.getElementById(id);
    const next = insertAtCursor(input, emoji, value);
    onChange(next.value);
    placeCursor(input, next.cursor);
  };

  return (
    <div>
      <div className="flex items-end gap-2">
        <div className="flex-1 min-w-0">
          <InputField
            id={id}
            name={id}
            label={label}
            required
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
            error={error}
            showError={false}
            placeholder={placeholder}
            disabled={disabled}
          />
        </div>
        <div className="pb-1.5">
          <EmojiPicker onSelect={insertEmoji} disabled={disabled} buttonProps={{ size: 'sm' }} />
        </div>
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : (
        <p className={`mt-1 text-xs ${count > maxChars ? 'text-red-600' : 'text-gray-500'}`}>
          {count}/{maxChars} characters
        </p>
      )}
    </div>
  );
};

export default CountedTitleField;
