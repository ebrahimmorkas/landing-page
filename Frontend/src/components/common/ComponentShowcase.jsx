import { useState } from 'react';
import { AccordionTest } from './Accordion';
import { AlertTest } from './Alert';
import { AutocompleteTest } from './Autocomplete';
import { AvatarTest } from './Avatar';
import { BadgeTest } from './Badge';
import { BreadcrumbsTest } from './Breadcrumbs';
import { ButtonTest } from './Buttons';
import { CardTest } from './Card';
import { CheckboxTest } from './Checkbox';
import { ConfirmDialogTest } from './ConfirmDialog';
import { DatePickerTest } from './DatePicker';
import { DateTimePickerTest } from './DateTimePicker';
import { DividerTest } from './Divider';
import { DropdownTest } from './DropDown';
import { EmojiPickerTest } from './EmojiPicker';
import { MediaPickerTest } from './MediaPicker';
import { EmptyStateTest } from './EmptyState';
import { FileUploadTest } from './FileUpload';
import { FormTest } from './Form';
import { InputFieldTest } from './InputField';
import { MenuTest } from './Menu';
import { ModalTest } from './Modal';
import { PaginationTest } from './Pagination';
import { ProgressBarTest } from './ProgressBar';
import { RadioTest } from './Radio';
import { SkeletonTest } from './Skeleton';
import { SliderTest } from './Slider';
import { SpinnerTest } from './Spinner';
import { StepperTest } from './Stepper';
import { SwitchTest } from './Switch';
import { TableTest } from './tables';
import { TabsTest } from './Tabs';
import { TextAreaTest } from './TextArea';
import { ToastProvider, ToastTest } from './Toast';
import { TooltipTest } from './Tooltip';
import StylePropsDemo from './shared/StylePropsDemo';

const DEMOS = {
  'Dynamic props': StylePropsDemo,
  Accordion: AccordionTest,
  Alert: AlertTest,
  Autocomplete: AutocompleteTest,
  Avatar: AvatarTest,
  Badge: BadgeTest,
  Breadcrumbs: BreadcrumbsTest,
  Button: ButtonTest,
  Card: CardTest,
  Checkbox: CheckboxTest,
  ConfirmDialog: ConfirmDialogTest,
  DatePicker: DatePickerTest,
  DateTimePicker: DateTimePickerTest,
  Divider: DividerTest,
  Dropdown: DropdownTest,
  EmojiPicker: EmojiPickerTest,
  MediaPicker: MediaPickerTest,
  EmptyState: EmptyStateTest,
  FileUpload: FileUploadTest,
  Form: FormTest,
  InputField: InputFieldTest,
  Menu: MenuTest,
  Modal: ModalTest,
  Pagination: PaginationTest,
  ProgressBar: ProgressBarTest,
  Radio: RadioTest,
  Skeleton: SkeletonTest,
  Slider: SliderTest,
  Spinner: SpinnerTest,
  Stepper: StepperTest,
  Switch: SwitchTest,
  Table: TableTest,
  Tabs: TabsTest,
  TextArea: TextAreaTest,
  Toast: ToastTest,
  Tooltip: TooltipTest,
};

/**
 * Development-only gallery of every reusable component's demo page.
 * Open /?preview=components while `npm run dev` is running.
 */
const ComponentShowcase = () => {
  const [active, setActive] = useState('Dynamic props');
  const Demo = DEMOS[active];

  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-gray-50">
        <nav className="w-52 shrink-0 border-r border-gray-200 bg-white p-3">
          <h2 className="mb-3 px-2 text-sm font-semibold text-gray-500">Components</h2>
          {Object.keys(DEMOS).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setActive(name)}
              className={`block w-full rounded px-2 py-1.5 text-left text-sm ${
                active === name ? 'bg-blue-50 font-medium text-blue-700' : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              {name}
            </button>
          ))}
        </nav>
        <main className="min-w-0 flex-1 overflow-auto">
          <Demo />
        </main>
      </div>
    </ToastProvider>
  );
};

export default ComponentShowcase;
