export interface RunningSquirrelToggleProps {
  /** Whether the sidebar is currently collapsed. */
  collapsed: boolean;
  /** True while the sidebar is actively animating open or closed. */
  isRunning?: boolean;
  /** Click handler to toggle sidebar state. */
  onToggle: () => void;
  /** Optional extra class name. */
  className?: string;
}

/**
 * Editorial line-art running squirrel toggle for collapsing/expanding the sidebar.
 * Faces left when open (to run left on collapse) and right when collapsed (to run right on expand).
 */
export function RunningSquirrelToggle({
  collapsed,
  isRunning = false,
  onToggle,
  className = '',
}: RunningSquirrelToggleProps) {
  const direction = collapsed ? 'right' : 'left';
  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <button
      type="button"
      className={`sq-squirrel-toggle sq-squirrel-toggle--${direction} ${
        isRunning ? 'sq-squirrel-toggle--running' : ''
      } ${className}`.trim()}
      title={label}
      aria-label={label}
      onClick={onToggle}
    >
      <svg
        width="30"
        height="22"
        viewBox="0 0 32 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="sq-squirrel-svg"
        aria-hidden="true"
      >
        <g transform={direction === 'left' ? 'translate(32, 0) scale(-1, 1)' : undefined}>
          {/* Bushy curled tail */}
          <g className="sq-sq-tail">
            <path d="M9.5 14.5c-4.2 0-6.5-2.8-5.8-6.2.5-2.6 2.9-4 4.9-2.5 1.1.9 1.4 2.5.6 3.8" />
          </g>
          {/* Body, head & ear */}
          <g className="sq-sq-body">
            <path d="M9.5 14.5c3-2.5 6.8-2.8 9.8-1.6 1.7.7 2.8 1.3 4 .5.7-.5 1.1-1.3.9-2.2-.2-.9-1.1-1.5-2-1.4l-.9-2-1.4 1.3" />
            <circle cx="21.4" cy="11.3" r="0.65" fill="currentColor" stroke="none" />
          </g>
          {/* Back leg */}
          <g className="sq-sq-leg-back">
            <path d="M11.5 15l-2.8 4.2" />
          </g>
          {/* Front leg */}
          <g className="sq-sq-leg-front">
            <path d="M18.2 14.2l3.2 3.8" />
          </g>
        </g>
      </svg>
    </button>
  );
}
