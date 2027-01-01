import { copy } from '@squirrel/ui';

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
  const childLabel =
    childType === 'folder'
      ? copy.entities.subfolder.toLowerCase()
      : copy.entities.list.toLowerCase();

  return (
    <div className="sq-modal-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="sq-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label={copy.inheritance.title(parentName)}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="sq-settings-card-title">
          {copy.inheritance.title(parentName)}
        </h3>
        <p className="sq-settings-card-desc">
          {copy.inheritance.description(
            parentName,
            propertyCount,
            childLabel,
            childName,
          )}
        </p>
        <div className="sq-modal-actions">
          <button
            type="button"
            className="sq-primary-btn"
            onClick={() => onConfirm(true)}
          >
            {copy.inheritance.confirmYes}
          </button>
          <button
            type="button"
            className="sq-secondary-btn"
            onClick={() => onConfirm(false)}
          >
            {copy.inheritance.confirmNo}
          </button>
          <button
            type="button"
            className="sq-icon-btn"
            onClick={onCancel}
          >
            {copy.actions.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}
