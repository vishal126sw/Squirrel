import { useMemo, useRef, useState } from 'react';
import type { FolderTreeNode } from '@squirrel/core';
import type { UseNotificationsResult } from '@squirrel/core/hooks';

export interface ExportSectionProps {
  nodes: FolderTreeNode[];
  notifications: UseNotificationsResult;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

function formatShortDate(date: Date): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mon = MONTHS[date.getMonth()];
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}-${mon}-${dd}`;
}

function slugifyScope(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^A-Za-z0-9_-]/g, '')
    .replace(/-+/g, '-') || 'export';
}

function flattenScopeOptions(
  nodes: FolderTreeNode[],
  prefix = '',
): Array<{ id: string; label: string; rawName: string }> {
  const out: Array<{ id: string; label: string; rawName: string }> = [];
  for (const node of nodes) {
    const label = prefix ? `${prefix} / ${node.name}` : node.name;
    out.push({
      id: node.id,
      label: `${node.item_type === 'folder' ? 'Stash' : 'Collection'}: ${label}`,
      rawName: node.name,
    });
    if (node.children.length > 0) {
      out.push(...flattenScopeOptions(node.children, label));
    }
  }
  return out;
}

interface ExportJob {
  scope: string;
  format: 'json' | 'md';
  filename: string;
}

export function ExportSection({ nodes, notifications }: ExportSectionProps) {
  const [scope, setScope] = useState<string>('all');
  const [format, setFormat] = useState<'json' | 'md'>('json');
  const [activeCount, setActiveCount] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const queueRef = useRef<ExportJob[]>([]);
  const processingRef = useRef<boolean>(false);

  const scopeOptions = useMemo(() => flattenScopeOptions(nodes), [nodes]);

  const processQueue = async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    try {
      while (queueRef.current.length > 0) {
        const job = queueRef.current.shift()!;
        try {
          const qs = new URLSearchParams({
            format: job.format,
            scope: job.scope,
          });
          const res = await fetch(`/v1/export?${qs.toString()}`);
          if (!res.ok) {
            throw new Error(`Export failed (HTTP ${res.status})`);
          }
          const blob = await res.blob();
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = job.filename;
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.URL.revokeObjectURL(url);

          notifications.notify({
            level: 'success',
            title: 'Download complete',
            message: `Finished downloading ${job.filename}.`,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Export failed.';
          setError(msg);
          notifications.notify({
            level: 'error',
            title: 'Download failed',
            message: `${job.filename}: ${msg}`,
          });
        } finally {
          setActiveCount((c) => Math.max(0, c - 1));
        }
      }
    } finally {
      processingRef.current = false;
    }
  };

  const handleEnqueueExport = () => {
    setError(null);
    const selectedOption = scopeOptions.find((o) => o.id === scope);
    const scopeName =
      scope === 'all'
        ? 'whole-app'
        : slugifyScope(selectedOption?.rawName ?? scope);
    const filename = `${scopeName}-${formatShortDate(new Date())}.${format}`;

    queueRef.current.push({ scope, format, filename });
    setActiveCount((c) => c + 1);

    notifications.notify({
      level: 'info',
      title: 'Download queued',
      message: `Added ${filename} to the download queue.`,
    });

    void processQueue();
  };

  return (
    <section className="sq-settings-card" aria-label="Export">
      <div className="sq-settings-card-header">
        <div>
          <h2 className="sq-settings-card-title">Export</h2>
        </div>
      </div>

      <div
        className="sq-quick-add-row"
        style={{ alignItems: 'center', flexWrap: 'wrap' }}
      >
        <select
          className="sq-input"
          style={{ flex: 1, minWidth: '200px' }}
          aria-label="Export scope"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
        >
          <option value="all">Whole App</option>
          {scopeOptions.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          className="sq-input"
          style={{ width: '165px', flex: '0 0 auto' }}
          aria-label="Export as"
          value={format}
          onChange={(e) => setFormat(e.target.value as 'json' | 'md')}
        >
          <option value="json">Export as JSON</option>
          <option value="md">Export as Markdown</option>
        </select>

        <button
          type="button"
          className="sq-primary-btn"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '7px 11px',
          }}
          title={activeCount > 0 ? `Downloading (${activeCount} queued)` : 'Download export'}
          aria-label="Download export"
          onClick={handleEnqueueExport}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </button>
      </div>

      {error && (
        <div className="sq-banner-error" style={{ marginTop: '8px' }}>
          {error}
        </div>
      )}
    </section>
  );
}
