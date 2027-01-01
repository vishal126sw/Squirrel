export interface InheritPromptModalProps {
  parentName: string;
  childName: string;
  childType: 'folder' | 'list';
  propertyCount: number;
  onConfirm: (inheritParentProperties: boolean) => void;
  onCancel: () => void;
}

export function InheritPromptModal({
  parentName,
  childName,
  childType,
  propertyCount,
  onConfirm,
  onCancel,
}: InheritPromptModalProps) {
  return (
    <div className="sq-modal-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="sq-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Inherit properties"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="sq-settings-card-title">
          Inherit properties from &ldquo;{parentName}&rdquo;?
        </h3>
        <p className="sq-settings-card-desc">
          &ldquo;{parentName}&rdquo; has <strong>{propertyCount}</strong> active{' '}
          {propertyCount === 1 ? 'property' : 'properties'}. Should the new {childType}{' '}
          <strong>&ldquo;{childName}&rdquo;</strong> inherit them automatically?
        </p>
        <div className="sq-modal-actions">
          <button
            type="button"
            className="sq-primary-btn"
            onClick={() => onConfirm(true)}
          >
            Yes, inherit properties
          </button>
          <button
            type="button"
            className="sq-secondary-btn"
            onClick={() => onConfirm(false)}
          >
            No, start fresh
          </button>
          <button
            type="button"
            className="sq-icon-btn"
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
