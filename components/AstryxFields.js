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
