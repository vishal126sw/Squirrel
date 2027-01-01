import { useState, type FormEvent } from 'react';
import type {
  EffectiveProperty,
  PropertyType,
} from '@squirrel/core';
import { copy } from '@squirrel/ui';

export interface PropertiesPanelProps {
  ownerName: string;
  ownerType: 'folder' | 'list';
  properties: EffectiveProperty[];
  loading: boolean;
  onAddProperty: (input: {
    label: string;
    type: PropertyType;
    options?: string[];
  }) => Promise<void>;
  onDeleteProperty: (propertyId: string) => Promise<void>;
}

const PROPERTY_TYPE_OPTIONS: { value: PropertyType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'url', label: 'URL' },
  { value: 'select', label: 'Select' },
  { value: 'multi_select', label: 'Multi-select' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'date', label: 'Date' },
];

export function PropertiesPanel({
  ownerName,
  ownerType,
  properties,
  loading,
  onAddProperty,
  onDeleteProperty,
}: PropertiesPanelProps) {
  const [open, setOpen] = useState<boolean>(false);
  const [adding, setAdding] = useState<boolean>(false);
  const [label, setLabel] = useState<string>('');
  const [type, setType] = useState<PropertyType>('text');
  const [optionsRaw, setOptionsRaw] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const needsOptions = type === 'select' || type === 'multi_select';

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = label.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      const options = needsOptions
        ? optionsRaw
            .split(',')
            .map((o) => o.trim())
            .filter(Boolean)
        : [];
      await onAddProperty({ label: trimmed, type, options });
      setLabel('');
      setOptionsRaw('');
      setAdding(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="sq-props-bar" aria-label={copy.entities.propertyPlural}>
      <div className="sq-props-bar-header">
        <button
          type="button"
          className="sq-secondary-btn"
          onClick={() => setOpen((prev) => !prev)}
        >
          {open ? copy.actions.hideTraits : copy.actions.showTraits(properties.length)}
        </button>

        {open && !adding && (
          <button
            type="button"
            className="sq-subtle-btn"
            style={{ flex: '0 0 auto', padding: '5px 10px' }}
            onClick={() => setAdding(true)}
          >
            {copy.actions.addTrait}
          </button>
        )}
      </div>

      {open && (
        <div className="sq-props-panel">
          {loading ? (
            <div className="sq-node-card-meta">Loading schema for {ownerName}…</div>
          ) : properties.length === 0 ? (
            <div className="sq-node-card-meta">
              {copy.empty.traitsHint(
                ownerType === 'folder'
                  ? copy.entities.folder.toLowerCase()
                  : copy.entities.list.toLowerCase(),
              )}
            </div>
          ) : (
            <div className="sq-props-list">
              {properties.map((prop) => (
                <div key={prop.id} className="sq-prop-chip">
                  <span className="sq-prop-chip-label">{prop.label}</span>
                  <span className="sq-prop-chip-type">{prop.type}</span>
                  {prop.inherited ? (
                    <span
                      className="sq-prop-chip-inherited"
                      title={`Inherited from ${prop.source_name}`}
                    >
                      Inherited · {prop.source_name}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="sq-icon-btn sq-icon-btn--danger"
                      title={`Delete property ${prop.label}`}
                      onClick={() => void onDeleteProperty(prop.id)}
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {adding && (
            <form className="sq-quick-add-row" onSubmit={handleSubmit}>
              <input
                autoFocus
                type="text"
                className="sq-input"
                placeholder="Property name (e.g. Priority, Rating)…"
                value={label}
                disabled={submitting}
                onChange={(e) => setLabel(e.target.value)}
              />
              <select
                className="sq-select"
                value={type}
                disabled={submitting}
                onChange={(e) => setType(e.target.value as PropertyType)}
              >
                {PROPERTY_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {needsOptions && (
                <input
                  type="text"
                  className="sq-input"
                  placeholder="Options (comma-separated)…"
                  value={optionsRaw}
                  disabled={submitting}
                  onChange={(e) => setOptionsRaw(e.target.value)}
                />
              )}
              <button
                type="submit"
                className="sq-primary-btn"
                disabled={submitting || !label.trim()}
              >
                Add
              </button>
              <button
                type="button"
                className="sq-secondary-btn"
                onClick={() => setAdding(false)}
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
