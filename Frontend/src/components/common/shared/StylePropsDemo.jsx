import { useState } from 'react';
import Button from '../Buttons';
import InputField from '../InputField';
import Dropdown from '../DropDown';
import Checkbox from '../Checkbox';
import Switch from '../Switch';
import Tabs from '../Tabs';
import Card from '../Card';
import Badge from '../Badge';
import Form from '../Form';
import { validations } from '../../../utils';

const CATEGORY_OPTIONS = [
  { value: 'design', label: 'Design' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'development', label: 'Development' },
  { value: 'seo', label: 'SEO' },
];

/**
 * Demo of the style-prop system: every value below lives in a plain object,
 * exactly as it would if it came from the backend, and is changed at runtime.
 */
const StylePropsDemo = () => {
  // Pretend this came from an API (e.g. per-business theme settings).
  const [theme, setTheme] = useState({
    primary: '#0f766e',
    primaryHover: '#115e59',
    text: '#0f172a',
    surface: '#f8fafc',
    radius: 10,
    fieldHeight: 44,
  });
  const [services, setServices] = useState(['design']);
  const [newsletter, setNewsletter] = useState(true);
  const [submitted, setSubmitted] = useState(null);

  const set = (key) => (e) =>
    setTheme((t) => ({ ...t, [key]: e.target.type === 'range' ? Number(e.target.value) : e.target.value }));

  return (
    <div className="p-8 space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dynamic style props</h1>
        <p className="text-sm text-gray-500 mt-1">
          Change the theme values; every component below reads them as props at runtime.
        </p>
      </div>

      <div className="flex flex-wrap gap-6 items-end p-4 bg-white border border-gray-200 rounded-lg">
        {[
          ['primary', 'Primary'],
          ['primaryHover', 'Primary hover'],
          ['text', 'Text'],
          ['surface', 'Surface'],
        ].map(([key, label]) => (
          <label key={key} className="text-xs text-gray-600 flex flex-col gap-1">
            {label}
            <input type="color" value={theme[key]} onChange={set(key)} className="h-8 w-14 cursor-pointer" />
          </label>
        ))}
        <label className="text-xs text-gray-600 flex flex-col gap-1">
          Radius: {theme.radius}px
          <input type="range" min={0} max={24} value={theme.radius} onChange={set('radius')} />
        </label>
        <label className="text-xs text-gray-600 flex flex-col gap-1">
          Field height: {theme.fieldHeight}px
          <input type="range" min={32} max={64} value={theme.fieldHeight} onChange={set('fieldHeight')} />
        </label>
      </div>

      <Card
        title="Contact us"
        subtitle="Card, fields and buttons all styled from props"
        bgColor={theme.surface}
        textColor={theme.text}
        borderRadius={theme.radius * 1.5}
        boxShadow="0 10px 30px rgba(15, 23, 42, 0.08)"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="Your name"
            name="demoName"
            placeholder="Jane Doe"
            required
            height={theme.fieldHeight}
            borderRadius={theme.radius}
            focusColor={theme.primary}
            placeholderColor="#94a3b8"
            styles={{ label: { textColor: theme.text, fontWeight: 600 } }}
          />
          <InputField
            label="Email"
            name="demoEmail"
            type="email"
            placeholder="jane@company.com"
            validations={[validations.email]}
            height={theme.fieldHeight}
            borderRadius={theme.radius}
            focusColor={theme.primary}
            styles={{ label: { textColor: theme.text, fontWeight: 600 } }}
          />
          <Dropdown
            label="Services (multi-select)"
            options={CATEGORY_OPTIONS}
            multiple
            searchable
            clearable
            value={services}
            onChange={setServices}
            placeholder="Pick services"
            searchPlaceholder="Filter services..."
            minHeight={theme.fieldHeight}
            borderRadius={theme.radius}
            styles={{
              label: { textColor: theme.text, fontWeight: 600 },
              chip: { bgColor: theme.primary, textColor: '#fff', borderRadius: theme.radius / 2 },
              optionSelected: { textColor: theme.primary, fontWeight: 600 },
              option: { hoverBgColor: `${theme.primary}14` },
              menu: { borderRadius: theme.radius },
            }}
          />
          <div className="flex flex-col justify-end gap-3">
            <Checkbox label="I agree to the terms" accentColor={theme.primary} textColor={theme.text} />
            <Switch
              label="Subscribe to newsletter"
              checked={newsletter}
              onChange={(e) => setNewsletter(e.target.checked)}
              activeColor={theme.primary}
              trackWidth={48}
              trackHeight={26}
              textColor={theme.text}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 mt-6">
          <Button
            bgColor={theme.primary}
            hoverBgColor={theme.primaryHover}
            textColor="#fff"
            borderRadius={theme.radius}
            height={theme.fieldHeight}
            focusColor={theme.primary}
          >
            Send message
          </Button>
          <Button
            variant="outline"
            textColor={theme.primary}
            borderColor={theme.primary}
            hoverBgColor={`${theme.primary}14`}
            borderRadius={theme.radius}
            height={theme.fieldHeight}
          >
            Cancel
          </Button>
          <Badge bgColor={theme.primary} textColor="#fff" dot dotColor="#fff" fontSize={12}>
            {services.length} selected
          </Badge>
        </div>
      </Card>

      <Tabs
        variant="pills"
        activeColor={theme.primary}
        items={[
          { key: 'a', label: 'Overview', content: <p className="text-sm text-gray-600">Tabs take activeColor too.</p> },
          { key: 'b', label: 'Pricing', content: <p className="text-sm text-gray-600">Second tab.</p> },
          { key: 'c', label: 'FAQ', content: <p className="text-sm text-gray-600">Third tab.</p> },
        ]}
      />

      <Card title="Config-driven Form" subtitle="fields[] + fieldDefaults, every key passed through" variant="outlined">
        <Form
          fieldDefaults={{ height: theme.fieldHeight, borderRadius: theme.radius, focusColor: theme.primary }}
          fieldTypeDefaults={{ checkbox: { accentColor: theme.primary }, radio: { accentColor: theme.primary, height: undefined } }}
          submitButtonProps={{ bgColor: theme.primary, hoverBgColor: theme.primaryHover, borderRadius: theme.radius }}
          showReset
          initialValues={{ plan: 'basic', interests: [] }}
          onSubmit={(values) => setSubmitted(values)}
          fields={[
            { name: 'company', label: 'Company', placeholder: 'Acme Ltd', required: true },
            {
              name: 'interests',
              type: 'multiselect',
              label: 'Interests',
              options: CATEGORY_OPTIONS,
              searchable: true,
              required: true,
              validations: [validations.maxSelected(2)],
              helperText: 'Pick up to 2',
            },
            {
              name: 'plan',
              type: 'radio',
              label: 'Plan',
              direction: 'horizontal',
              options: [
                { value: 'basic', label: 'Basic' },
                { value: 'pro', label: 'Pro' },
              ],
            },
            {
              name: 'teamSize',
              type: 'number',
              label: 'Team size (Pro only)',
              hidden: (values) => values.plan !== 'pro',
              required: true,
              validations: [validations.numberRange(1, 500)],
            },
            { name: 'startDate', type: 'date', label: 'Start date' },
            { name: 'notes', type: 'textarea', label: 'Notes', rows: 3, maxLength: 200, showCharCount: true },
            { name: 'agree', type: 'checkbox', label: 'I accept the terms', required: true },
          ]}
        />
        {submitted && (
          <pre className="mt-4 text-xs bg-gray-50 border border-gray-200 rounded p-3 overflow-auto">
            {JSON.stringify(submitted, null, 2)}
          </pre>
        )}
      </Card>
    </div>
  );
};

export default StylePropsDemo;
