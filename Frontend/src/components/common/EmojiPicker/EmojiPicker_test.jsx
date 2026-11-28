import React, { useRef, useState } from 'react';
import EmojiPicker from './EmojiPicker';
import { insertAtCursor, placeCursor } from './cursor';
import InputField from '../InputField';
import { countCharacters } from '../../../utils/text';

/**
 * Interactive testing component for EmojiPicker (/?preview=components)
 */
const EmojiPickerTest = () => {
  const [value, setValue] = useState('Big sale ');
  const wrapperRef = useRef(null);

  const insert = (emoji) => {
    const input = wrapperRef.current?.querySelector('input');
    const next = insertAtCursor(input, emoji, value);
    setValue(next.value);
    placeCursor(input, next.cursor);
  };

  return (
    <div className="space-y-3 max-w-md" ref={wrapperRef}>
      <InputField
        name="emojiDemo"
        label="Text with emojis (inserted at the cursor)"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        helperText={`${countCharacters(value)} characters (an emoji counts as 1)`}
      />
      <EmojiPicker onSelect={insert} />
    </div>
  );
};

export default EmojiPickerTest;
