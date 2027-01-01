import type { ReactNode } from 'react';
import type { SavedItemCardProps } from '@squirrel/ui';

export interface ExtendedSavedItemCardProps extends SavedItemCardProps {
  /** Optional slot for rendering consistent dynamic custom property fields. */
  propertiesSlot?: ReactNode;
}

export function SavedItemCard({
  id,
  title,
  url,
  sourceType,
  siteLabel,
  notes,
  tags = [],
  isRead = false,
  savedAtLabel,
  onOpen,
  onToggleRead,
  onDelete,
  propertiesSlot,
  className = '',
}: ExtendedSavedItemCardProps) {
  const isReel = sourceType === 'instagram_reel';
  const badgeLabel = siteLabel ?? (isReel ? 'Instagram Reel' : 'Web');

  return (
    <article
      className={`sq-item-card ${isRead ? 'sq-item-card--read' : ''} ${className}`}
    >
      <div className="sq-item-main">
        <div className="sq-item-title-row">
          <span
            className={`sq-source-pill ${
              isReel ? 'sq-source-pill--reel' : 'sq-source-pill--web'
            }`}
          >
            {badgeLabel}
          </span>

          <button
            type="button"
            className="sq-item-title-btn"
            onClick={() => onOpen?.(id, url)}
          >
            {title}
          </button>

          {savedAtLabel && (
            <span className="sq-node-card-meta">· {savedAtLabel}</span>
          )}
        </div>

        <div className="sq-item-url" title={url}>
          {url}
        </div>

        {notes && <div className="sq-node-card-meta">{notes}</div>}

        {tags.length > 0 && (
          <div className="sq-item-tags">
            {tags.map((tag) => (
              <span key={tag} className="sq-tag">
                #{tag}
              </span>
            ))}
          </div>
        )}

        {propertiesSlot}
      </div>

      <div className="sq-item-actions">
        {onToggleRead && (
          <button
            type="button"
            className="sq-subtle-btn"
            onClick={() => onToggleRead(id, !isRead)}
          >
            {isRead ? 'Unread' : 'Mark Read'}
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            className="sq-icon-btn sq-icon-btn--danger"
            title="Soft delete item"
            onClick={() => onDelete(id)}
          >
            ✕
          </button>
        )}
      </div>
    </article>
  );
}
