import React from 'react';
import { StyledSelect, type StyledSelectOption } from './StyledSelect';
import type { EngineInputSize } from './EngineInput';

type NativeSelectProps = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'children' | 'value' | 'defaultValue' | 'onChange' | 'size' | 'multiple'>;
export interface EngineSelectProps extends NativeSelectProps {
  children?: React.ReactNode;
  options?: StyledSelectOption[];
  value?: string | number;
  defaultValue?: string | number;
  onChange?: React.ChangeEventHandler<HTMLSelectElement>;
  searchable?: boolean;
  size?: EngineInputSize;
  triggerClassName?: string;
}

const splitSelectClasses = (className: string) => {
  const tokens = className.split(/\s+/).filter(Boolean);
  // These classes styled the old native select. The shared trigger now owns its surface.
  const legacySurface = /^(?:uie-input(?:-|$)|rounded(?:-|$)|border(?:-|$)|bg-|focus:|focus-visible:|outline(?:-|$)|ring(?:-|$)|shadow(?:-|$)|appearance-)/;
  const triggerSizing = /^(?:px-|py-|p-|text-|min-h-|h-)/;
  const layoutAndSizing = tokens.filter((token) => !legacySurface.test(token));
  return {
    wrapperClassName: layoutAndSizing.filter((token) => !triggerSizing.test(token)).join(' '),
    sizingClassName: layoutAndSizing.filter((token) => triggerSizing.test(token)).join(' '),
  };
};

const textContent = (node: React.ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textContent).join('');
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) return textContent(node.props.children);
  return '';
};

function readOptions(children: React.ReactNode): StyledSelectOption[] {
  return React.Children.toArray(children).flatMap((child) => {
    if (!React.isValidElement<{ children?: React.ReactNode; value?: string | number; disabled?: boolean }>(child)) return [];
    if (child.type === React.Fragment || child.type === 'optgroup') return readOptions(child.props.children);
    if (child.type !== 'option') return [];
    const label = textContent(child.props.children).trim();
    return [{ value: String(child.props.value ?? label), label, disabled: child.props.disabled }];
  });
}

/** Native-select-compatible adapter backed by the themed, searchable UI-engine select. */
export function EngineSelect({ children, options: suppliedOptions, value, defaultValue, onChange, searchable, size, id, name, disabled, required, className = '', triggerClassName = '', style, 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, 'aria-describedby': ariaDescribedBy, 'aria-invalid': ariaInvalid, ...rest }: EngineSelectProps) {
  const options = React.useMemo(() => suppliedOptions ?? readOptions(children), [children, suppliedOptions]);
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const selectedValue = String(value ?? internalValue ?? options.find((option) => !option.disabled)?.value ?? '');
  const { wrapperClassName, sizingClassName } = splitSelectClasses(className);
  const change = (nextValue: string) => {
    if (value === undefined) setInternalValue(nextValue);
    if (!onChange) return;
    const target = { value: nextValue, name: name ?? '', id: id ?? '', required: Boolean(required), disabled: Boolean(disabled) };
    onChange({ target, currentTarget: target } as unknown as React.ChangeEvent<HTMLSelectElement>);
  };
  return <>
    <StyledSelect
      id={id}
      value={selectedValue}
      onChange={change}
      options={options}
      placeholder={selectedValue ? undefined : 'Choose a value'}
      ariaLabel={ariaLabel}
      ariaLabelledBy={ariaLabelledBy}
      ariaDescribedBy={ariaDescribedBy}
      ariaInvalid={ariaInvalid === true || ariaInvalid === 'true' || ariaInvalid === 'grammar' || ariaInvalid === 'spelling'}
      ariaRequired={Boolean(required)}
      disabled={disabled}
      searchable={searchable}
      size={size}
      className={wrapperClassName}
      triggerClassName={`${sizingClassName} ${triggerClassName}`}
      style={style}
    />
    {name && <input type="hidden" name={name} form={rest.form} value={selectedValue} disabled={disabled} />}
    {rest.title && <span className="sr-only">{rest.title}</span>}
  </>;
}
