'use client';

// المرحلة الرابعة Astryx (2026-12-31): محوّلات رقيقة فوق مكوّنات Astryx
// الفعلية (TextInput/TextArea/Selector/MultiSelector/CheckboxInput/Table)
// بواجهة خصائص قريبة من العناصر الأصلية، حتى يتحول كل حقل دون تغيير
// منطق الحفظ أو شكل الصفحة: onChange يستلم حدثًا بنفس e.target.value/checked.
// التسميات مخفية بصريًا لأن كل حقل له label ظاهر أصلًا في الصفحة.
import React, { useState } from 'react';
import { TextInput } from '@astryxdesign/core/TextInput';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Selector } from '@astryxdesign/core/Selector';
import { MultiSelector } from '@astryxdesign/core/MultiSelector';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Switch } from '@astryxdesign/core/Switch';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Slider } from '@astryxdesign/core/Slider';
import { DateTimeInput } from '@astryxdesign/core/DateTimeInput';
import { TimeInput } from '@astryxdesign/core/TimeInput';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { Table, TableHeader, TableBody, TableFooter, TableRow, TableCell, TableHeaderCell } from '@astryxdesign/core/Table';

const fakeEvent = (value, checked) => {
  const target = { value, checked, selectedOptions: Array.isArray(value) ? value.map((v) => ({ value: v })) : [] };
  return { target, currentTarget: target, preventDefault() {}, stopPropagation() {} };
};
const labelOf = (p) => p['aria-label'] || p.title || p.placeholder || 'حقل';
const containerStyle = (p) => ({ width: '100%', ...(p.style || {}), ...(p.dir ? { direction: p.dir } : {}) });

export function AxTextInput(props) {
  const { type = 'text', value, defaultValue, onChange, placeholder, disabled, readOnly,
    className, maxLength, autoFocus, autoComplete, name, required, inputMode, onKeyDown, onBlur, onFocus } = props;
  const [inner, setInner] = useState(defaultValue ?? '');
  const controlled = value !== undefined;
  const safeType = ['text', 'password', 'email', 'search', 'tel', 'url'].includes(type) ? type : 'text';
  return (
    <TextInput
      type={safeType}
      label={labelOf(props)} isLabelHidden
      value={String(controlled ? value ?? '' : inner)}
      onChange={(v) => {
        const next = maxLength ? v.slice(0, Number(maxLength)) : v;
        if (!controlled) setInner(next);
        onChange?.(fakeEvent(next));
      }}
      placeholder={placeholder}
      isDisabled={!!disabled} isReadOnly={!!readOnly} isRequired={!!required}
      hasAutoFocus={!!autoFocus} autoComplete={autoComplete} htmlName={name}
      inputMode={inputMode} onKeyDown={onKeyDown} onBlur={onBlur} onFocus={onFocus}
      containerClassName={className} containerStyle={containerStyle(props)}
    />
  );
}

// حقول الأرقام: TextInput بوضع لوحة أرقام، لا NumberInput، لأن NumberInput
// يلتزم عند فقد التركيز ويرفض خارج النطاق، بينما حقولنا تحفظ نصًا فوريًا
// وتسمح بالفراغ (فاضي = بلا حد) والتحقق عند الحفظ.
export function AxNumberInput(props) {
  return <AxTextInput {...props} type="text" inputMode={props.inputMode || 'decimal'} />;
}

export function AxTextArea(props) {
  const { value, defaultValue, onChange, placeholder, disabled, readOnly, className,
    rows, maxLength, autoFocus, autoComplete, name, required, onBlur, onFocus, onPaste } = props;
  const [inner, setInner] = useState(defaultValue ?? '');
  const controlled = value !== undefined;
  return (
    <TextArea
      label={labelOf(props)} isLabelHidden
      value={String(controlled ? value ?? '' : inner)}
      onChange={(v) => { if (!controlled) setInner(v); onChange?.(fakeEvent(v)); }}
      placeholder={placeholder} rows={rows ? Number(rows) : 3}
      htmlMaxLength={maxLength ? Number(maxLength) : undefined}
      isDisabled={!!disabled} isReadOnly={!!readOnly} isRequired={!!required}
      hasAutoFocus={!!autoFocus} autoComplete={autoComplete} htmlName={name}
      onBlur={onBlur} onFocus={onFocus} onPaste={onPaste}
      containerClassName={className} containerStyle={containerStyle(props)}
    />
  );
}

const textOf = (node) => {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement(node)) return textOf(node.props.children);
  return '';
};

function optionsOf(children) {
  const out = [];
  const walk = (node) => {
    if (node == null || typeof node === 'boolean') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!React.isValidElement(node)) return;
    if (node.type === 'option') {
      const label = textOf(node.props.children);
      out.push({ value: String(node.props.value ?? label), label, disabled: !!node.props.disabled });
    } else if (node.type === 'optgroup') {
      out.push({ type: 'section', title: node.props.label || '', options: optionsOf(node.props.children) });
    } else {
      walk(node.props.children);
    }
  };
  walk(children);
  return out;
}

export function AxSelect(props) {
  const { value, defaultValue, onChange, disabled, className, name, required, multiple, children } = props;
  const options = optionsOf(children);
  const [inner, setInner] = useState(defaultValue ?? (multiple ? [] : ''));
  const controlled = value !== undefined;
  const cur = controlled ? value : inner;
  if (multiple) {
    const vals = (Array.isArray(cur) ? cur : [cur]).filter((v) => v != null).map(String);
    return (
      <MultiSelector
        label={labelOf(props)} isLabelHidden options={options} value={vals}
        onChange={(vals2) => { if (!controlled) setInner(vals2); onChange?.(fakeEvent(vals2)); }}
        isDisabled={!!disabled} isRequired={!!required} htmlName={name}
        containerClassName={className} containerStyle={containerStyle(props)}
      />
    );
  }
  const curStr = String(cur ?? '');
  const hasCur = options.some((o) => o.value === curStr || (o.options || []).some((x) => x.value === curStr));
  const opts = hasCur ? options : [{ value: curStr, label: curStr || 'اختر…' }, ...options];
  return (
    <Selector
      label={labelOf(props)} isLabelHidden options={opts} value={curStr}
      onChange={(v) => { const next = v ?? ''; if (!controlled) setInner(next); onChange?.(fakeEvent(next)); }}
      isDisabled={!!disabled} isRequired={!!required} htmlName={name}
      containerClassName={className} containerStyle={containerStyle(props)}
    />
  );
}

export function AxCheckbox(props) {
  const { checked, defaultChecked, onChange, disabled, className, style, name, required } = props;
  const [inner, setInner] = useState(!!defaultChecked);
  const controlled = checked !== undefined;
  return (
    <span className={className} style={{ display: 'inline-flex', ...(style || {}) }}>
      <CheckboxInput
        label={labelOf(props)} isLabelHidden
        value={controlled ? !!checked : inner}
        onChange={(v) => { if (!controlled) setInner(v); onChange?.(fakeEvent(undefined, v)); }}
        isDisabled={!!disabled} isRequired={!!required} htmlName={name}
      />
    </span>
  );
}

// جداول: تحويل عناصر الجدول الأصلية لمكوّنات Astryx Table بوضع children،
// مع الحفاظ على محتوى الخلايا وكلاساتها وأنماطها ونقراتها داخل غلاف.
function convertTableNode(node, inHeader) {
  if (node == null || typeof node === 'boolean' || typeof node === 'string' || typeof node === 'number') return node;
  if (Array.isArray(node)) return node.map((n, i) => <React.Fragment key={n?.key ?? i}>{convertTableNode(n, inHeader)}</React.Fragment>);
  if (!React.isValidElement(node)) return node;
  const { type, props, key } = node;
  if (type === 'thead') return <TableHeader key={key}>{convertTableNode(props.children, true)}</TableHeader>;
  if (type === 'tbody') return <TableBody key={key}>{convertTableNode(props.children, false)}</TableBody>;
  if (type === 'tfoot') return <TableFooter key={key}>{convertTableNode(props.children, false)}</TableFooter>;
  if (type === 'tr') {
    return (
      <TableRow key={key} isHeaderRow={!!inHeader}>
        {convertTableNode(props.children, inHeader)}
      </TableRow>
    );
  }
  if (type === 'th' || type === 'td') {
    const Cell = type === 'th' ? TableHeaderCell : TableCell;
    const wrap = props.className || props.style || props.onClick || props.title;
    const content = wrap
      ? <span className={props.className} style={props.style} onClick={props.onClick} title={props.title}>{props.children}</span>
      : props.children;
    return <Cell key={key} colSpan={props.colSpan} rowSpan={props.rowSpan}>{content}</Cell>;
  }
  if (props.children) return React.cloneElement(node, {}, convertTableNode(props.children, inHeader));
  return node;
}

export function AxTable(props) {
  const { children, className, style } = props;
  const kids = React.Children.toArray(children);
  const hasSection = kids.some((k) => React.isValidElement(k) && ['thead', 'tbody', 'tfoot'].includes(k.type));
  const body = hasSection ? convertTableNode(children, false) : <TableBody>{convertTableNode(children, false)}</TableBody>;
  const table = <Table hasHover dividers="rows">{body}</Table>;
  return (className || style) ? <div className={className} style={style}>{table}</div> : table;
}

// المرحلة الخامسة Astryx (2026-12-31): مفاتيح تبديل وملفات ومدى وتاريخ-وقت
// ووقت بمكوّنات Astryx الفعلية، ولون مغلف بثيمه (لا مكوّن منتقي لون في
// Astryx 0.7.36) بنفس حدث e.target.value/files حتى لا يتغير منطق الحفظ.
export function AxSwitchInput(props) {
  const { checked, defaultChecked, onChange, disabled, name, danger, title } = props;
  const [inner, setInner] = useState(!!defaultChecked);
  const controlled = checked !== undefined;
  const sw = (
    <Switch label={labelOf(props)} isLabelHidden
      value={controlled ? !!checked : inner}
      onChange={(v) => { if (!controlled) setInner(v); onChange?.(fakeEvent(undefined, v)); }}
      isDisabled={!!disabled} htmlName={name} />
  );
  // المرحلة السادسة: مفتاح الخطر (تعطيل عام) — Switch Astryx نفسه لكن
  // بتوكن accent أحمر محليًا على الغلاف، فمسار المفتاح وهو شغال يبقى
  // أحمر بدل دهبي الثيم، ودلالة التحذير ما تضيعش. لا متغير خطر في
  // Switch 0.7.36، وتجاوز التوكن على الغلاف هو الطريقة الآمنة.
  if (!danger) return sw;
  return (
    <span title={title} style={{ display: 'inline-block', '--color-accent': '#c0392b', '--color-accent-muted': 'rgba(192,57,43,.16)' }}>{sw}</span>
  );
}

// المرحلة السادسة: حقل ملف مخفي يُفتح برمجيًا من زرار آخر (ImageUrlInput
// وTransferForm). FileInput في Astryx 0.7.36 يمرر ref لحقل الملف الأصلي
// نفسه، فالزرار الخارجي ينادي ref.current.click() زي ما كان بالضبط،
// والحاوية مخفية بصريًا (1px وشفافة) بدل display:none حتى يفضل الفتح
// البرمجي شغال في كل المتصفحات. بعد كل اختيار نصفّر القيمة حتى اختيار
// نفس الملف تاني يولّد حدث، زي e.target.value='' في الأصلي.
export const AxHiddenFileInput = React.forwardRef(function AxHiddenFileInput(props, ref) {
  const { onChange, accept, disabled, multiple, name } = props;
  const [file, setFile] = useState(null);
  return (
    <FileInput ref={ref} label={labelOf(props)} isLabelHidden value={file}
      onChange={(f) => {
        setFile(null);
        const files = f == null ? [] : (Array.isArray(f) ? f : [f]);
        if (!files.length) return;
        const ev = fakeEvent('');
        ev.target.files = files; ev.currentTarget.files = files;
        onChange?.(ev);
      }}
      accept={accept} isMultiple={!!multiple} isDisabled={!!disabled} htmlName={name}
      placeholder="اختر ملفًا"
      containerStyle={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', pointerEvents: 'none' }} />
  );
});

export function AxFileInput(props) {
  const { onChange, accept, disabled, className, style, multiple, name } = props;
  const [file, setFile] = useState(null);
  return (
    <FileInput label={labelOf(props)} isLabelHidden value={file}
      onChange={(f) => {
        setFile(f);
        const files = f == null ? [] : (Array.isArray(f) ? f : [f]);
        const ev = fakeEvent('');
        ev.target.files = files; ev.currentTarget.files = files;
        onChange?.(ev);
      }}
      accept={accept} isMultiple={!!multiple} isDisabled={!!disabled} htmlName={name}
      placeholder="اختر ملفًا"
      containerClassName={className} containerStyle={containerStyle(props)} />
  );
}

export function AxRangeInput(props) {
  const { value, defaultValue, onChange, min = 0, max = 100, step = 1, disabled, className, name } = props;
  const [inner, setInner] = useState(Number(defaultValue ?? min));
  const controlled = value !== undefined;
  const cur = controlled ? Number(value) : inner;
  return (
    <Slider label={labelOf(props)} isLabelHidden value={Number.isFinite(cur) ? cur : Number(min)}
      min={Number(min)} max={Number(max)} step={Number(step)}
      onChange={(v) => { if (!controlled) setInner(v); onChange?.(fakeEvent(String(v))); }}
      isDisabled={!!disabled} htmlName={name} valueDisplay="none" width="100%"
      containerClassName={className} containerStyle={containerStyle(props)} />
  );
}

export function AxDateTimeInput(props) {
  const { value, defaultValue, onChange, disabled, className, name, required } = props;
  const [inner, setInner] = useState(defaultValue || undefined);
  const controlled = value !== undefined;
  const cur = controlled ? (value || undefined) : inner;
  return (
    <DateTimeInput label={labelOf(props)} isLabelHidden value={cur} hasClear
      onChange={(v) => { if (!controlled) setInner(v); onChange?.(fakeEvent(v || '')); }}
      isDisabled={!!disabled} isRequired={!!required} width="100%"
      containerClassName={className} containerStyle={containerStyle(props)} />
  );
}

export function AxTimeInput(props) {
  const { value, defaultValue, onChange, disabled, className, required } = props;
  const [inner, setInner] = useState(defaultValue || undefined);
  const controlled = value !== undefined;
  const cur = controlled ? (value || undefined) : inner;
  return (
    <TimeInput label={labelOf(props)} isLabelHidden value={cur}
      onChange={(v) => { if (!controlled) setInner(v); onChange?.(fakeEvent(v || '')); }}
      isDisabled={!!disabled} isRequired={!!required}
      containerClassName={className} containerStyle={containerStyle(props)} />
  );
}

// منتقي اللون: لا مقابل في Astryx، فالعنصر الأصلي مغلف بتوكنز الثيم
// (حدود ونصف قطر وخلفية لوحة) مع عرض قيمة hex، ونفس حدث التغيير.
export function AxColorInput(props) {
  const { value, defaultValue, onChange, disabled, className, style, title, name } = props;
  const [inner, setInner] = useState(defaultValue || '#7c5cff');
  const controlled = value !== undefined;
  const cur = controlled ? (value || '#7c5cff') : inner;
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...(style || {}) }}>
      <input type="color" value={cur} disabled={disabled} title={title} name={name}
        aria-label={labelOf(props)}
        onChange={(e) => { if (!controlled) setInner(e.target.value); onChange?.(e); }}
        style={{ width: 56, height: 36, minWidth: 56, padding: 3, border: '1px solid var(--border)', borderRadius: 'var(--r-sm, 8px)', background: 'var(--panel2)', cursor: disabled ? 'not-allowed' : 'pointer' }} />
      <code dir="ltr" style={{ fontSize: '.8rem', color: 'var(--muted)' }}>{cur}</code>
    </span>
  );
}

// شرائح اختيار متعدد: ToggleButton من Astryx بدل label.chip بمربع مخفي،
// بنفس حالة الاختيار ودالة التبديل.
export function AxChipToggle({ label, checked, onChange, disabled }) {
  return (
    <ToggleButton label={String(label)} size="sm" isPressed={!!checked} isDisabled={!!disabled}
      onPressedChange={() => onChange?.(fakeEvent(undefined, !checked))} />
  );
}
