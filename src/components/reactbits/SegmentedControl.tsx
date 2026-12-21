'use client';

// Source-adapted from ReactBits RubberSegment-TS-CSS at
// 9481af758aae6cfb34c3652ec40a1c099360331f. Copyright (c) 2026 David Haz.
// Full MIT + Commons Clause notice: ../../../THIRD_PARTY_NOTICES.md.
// Native radios replace pointer physics, duplicated labels and manual key handling.
import { useId } from 'react';
import styles from './SegmentedControl.module.css';

export interface SegmentedControlProps {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  name?: string;
  className?: string;
}

export function SegmentedControl({
  label,
  value,
  options,
  onChange,
  name,
  className,
}: SegmentedControlProps) {
  const generatedName = useId();
  const groupName = name ?? `segment-${generatedName}`;

  return (
    <fieldset className={`${styles.group}${className ? ` ${className}` : ''}`}>
      <legend className={styles.legend}>{label}</legend>
      <div className={styles.track}>
        {options.map((option) => (
          <label className={styles.option} key={option.value}>
            <input
              className={styles.radio}
              type="radio"
              name={groupName}
              value={option.value}
              checked={value === option.value}
              onChange={(event) => {
                if (event.currentTarget.checked) onChange(event.currentTarget.value);
              }}
            />
            <span className={styles.item}>{option.label}</span>
          </label>
        ))}
      </div>
      <noscript>
        <p className={styles.fallback}>Enable JavaScript to update this view.</p>
      </noscript>
    </fieldset>
  );
}
