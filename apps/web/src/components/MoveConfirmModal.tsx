import { useState } from 'react';
import type {
  MoveCollisionResolution,
  MoveInheritanceStrategy,
  MovePreviewResponse,
} from '@squirrel/core';
import { copy } from '@squirrel/ui';

export interface MoveConfirmModalProps {
  preview: MovePreviewResponse;
  submitting: boolean;
  onConfirm: (
    strategy: MoveInheritanceStrategy,
    resolveCollisions: MoveCollisionResolution,
  ) => void;
  onCancel: () => void;
}

export function MoveConfirmModal({
  preview,
  submitting,
  onConfirm,
  onCancel,
}: MoveConfirmModalProps) {
  const [strategy, setStrategy] = useState<MoveInheritanceStrategy>('merge');
  const [collisionResolution, setCollisionResolution] =
    useState<MoveCollisionResolution>('keep_existing');

  const isBulk = preview.affected_items.length > 1;
  const hasOwnTraits = preview.affected_items.some((i) => i.own_trait_count > 0);

  return (
    <div
      className="sq-cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Confirm move and Trait inheritance"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) onCancel();
      }}
    >
      <div className="sq-move-modal">
        <div className="sq-move-header">
          <h3 className="sq-settings-card-title">
            Move into &ldquo;{preview.target_name}&rdquo;
          </h3>
          <p className="sq-settings-card-desc">
            {isBulk
              ? `${preview.affected_items.length} selected items will be moved into "${preview.target_name}", which defines inherited ${copy.entities.propertyPlural}.`
              : `"${preview.affected_items[0]?.name}" is moving into "${preview.target_name}", which defines inherited ${copy.entities.propertyPlural}.`}
          </p>
        </div>

        <div className="sq-move-body">
          <div className="sq-move-section">
            <div className="sq-move-label">
              Incoming {copy.entities.propertyPlural} from target {copy.entities.folder}:
            </div>
            <div className="sq-move-chips">
              {preview.incoming_traits.map((trait) => (
                <span key={trait.id} className="sq-move-trait-chip">
                  <strong>{trait.label}</strong>
                  <span className="sq-move-trait-type">{trait.type}</span>
                </span>
              ))}
            </div>
          </div>

          {preview.total_affected_descendants > 0 && (
            <div className="sq-move-warning">
              <strong>Nested descendants:</strong> {preview.total_affected_descendants}{' '}
              inheriting {copy.entities.subfolder.toLowerCase()} /{' '}
              {copy.entities.list.toLowerCase()} item
              {preview.total_affected_descendants === 1 ? '' : 's'} inside this{' '}
              {copy.entities.folder.toLowerCase()} will also receive these updated{' '}
              {copy.entities.propertyPlural}.
            </div>
          )}

          {preview.collisions.length > 0 && (
            <div className="sq-move-warning">
              <strong>{copy.entities.property} name collision:</strong>{' '}
              {preview.collisions
                .map((c) =>
                  c.type_mismatch
                    ? `${c.existing_label} (${c.existing_type} vs. ${c.target_type})`
                    : `${c.existing_label} (${c.existing_type})`,
                )
                .join(', ')}
              .
              {strategy === 'merge' && (
                <div className="sq-move-collision-choices">
                  <label className="sq-move-radio">
                    <input
                      type="radio"
                      name="collisionResolution"
                      checked={collisionResolution === 'keep_existing'}
                      onChange={() => setCollisionResolution('keep_existing')}
                    />
                    <span>Keep existing values &amp; definition</span>
                  </label>
                  <label className="sq-move-radio">
                    <input
                      type="radio"
                      name="collisionResolution"
                      checked={collisionResolution === 'adopt_target'}
                      onChange={() => setCollisionResolution('adopt_target')}
                    />
                    <span>Adopt target {copy.entities.folder.toLowerCase()}&rsquo;s definition</span>
                  </label>
                </div>
              )}
            </div>
          )}

          <div className="sq-move-section">
            <div className="sq-move-label">
              How should existing {copy.entities.propertyPlural} be handled?
            </div>
            <label className="sq-move-option">
              <input
                type="radio"
                name="moveStrategy"
                checked={strategy === 'merge'}
                onChange={() => setStrategy('merge')}
              />
              <div>
                <div className="sq-move-option-title">Keep &amp; Merge</div>
                <div className="sq-move-option-desc">
                  Keep existing {copy.entities.propertyPlural} and saved values alongside the newly inherited target {copy.entities.propertyPlural}.
                </div>
              </div>
            </label>

            {hasOwnTraits && (
              <label className="sq-move-option">
                <input
                  type="radio"
                  name="moveStrategy"
                  checked={strategy === 'drop_old'}
                  onChange={() => setStrategy('drop_old')}
                />
                <div>
                  <div className="sq-move-option-title">Drop / Delete Old {copy.entities.propertyPlural}</div>
                  <div className="sq-move-option-desc">
                    Soft-delete existing own {copy.entities.propertyPlural} and adopt only the target {copy.entities.folder.toLowerCase()}&rsquo;s {copy.entities.propertyPlural}.
                  </div>
                </div>
              </label>
            )}

            <label className="sq-move-option">
              <input
                type="radio"
                name="moveStrategy"
                checked={strategy === 'detach_inheritance'}
                onChange={() => setStrategy('detach_inheritance')}
              />
              <div>
                <div className="sq-move-option-title">Keep Existing Only (Do Not Inherit)</div>
                <div className="sq-move-option-desc">
                  Move into &ldquo;{preview.target_name}&rdquo; without inheriting its {copy.entities.propertyPlural}.
                </div>
              </div>
            </label>
          </div>
        </div>

        <div className="sq-move-footer">
          <button
            type="button"
            className="sq-btn sq-btn-ghost"
            disabled={submitting}
            onClick={onCancel}
          >
            {copy.actions.cancel}
          </button>
          <button
            type="button"
            className="sq-btn sq-btn-primary"
            disabled={submitting}
            onClick={() => onConfirm(strategy, collisionResolution)}
          >
            {submitting ? 'Moving…' : copy.actions.confirmMove}
          </button>
        </div>
      </div>
    </div>
  );
}
