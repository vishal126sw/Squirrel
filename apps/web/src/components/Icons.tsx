/**
 * Minimal line-art Squirrel & Acorn SVG marks for editorial branding & empty states.
 */

export function AcornIcon({
  size = 18,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`sq-acorn-icon ${className}`.trim()}
      aria-hidden="true"
    >
      {/* Stem */}
      <path d="M12 2.5c0 1.4.4 2.2 1.2 2.8" />
      {/* Cap */}
      <path d="M5 10.5c0-3.2 3.1-5.2 7-5.2s7 2 7 5.2H5Z" />
      <path d="M5 10.5c2.2.8 4.6 1.1 7 1.1s4.8-.3 7-1.1" />
      {/* Nut body */}
      <path d="M6.4 11.2c0 5.3 2.5 8.5 5.6 10.3 3.1-1.8 5.6-5 5.6-10.3" />
    </svg>
  );
}

export function FolderLineIcon({
  size = 14,
  open = false,
}: {
  size?: number;
  open?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`sq-stash-icon ${open ? 'sq-stash-icon--open' : ''}`}
      aria-hidden="true"
    >
      {/* Tiny acorn peeking out when opened */}
      <g className="sq-stash-peek">
        <path d="M9.5 9.5c0-1.6 1.1-2.5 2.5-2.5s2.5.9 2.5 2.5" />
        <path d="M12 5.5v1.5" />
      </g>
      {/* Stash box body */}
      <path d="M4 10h16v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8Z" />
      <path d="M10 14h4" />
      {/* Hinged lid (rotates smoothly around left hinge) */}
      <g className="sq-stash-lid">
        <path d="M3 10V8a1.5 1.5 0 0 1 1.5-1.5h15A1.5 1.5 0 0 1 21 8v2H3Z" />
      </g>
    </svg>
  );
}

export function ListLineIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="sq-list-icon"
      aria-hidden="true"
    >
      <line className="sq-list-line sq-list-line--1" x1="8" y1="6" x2="21" y2="6" />
      <line className="sq-list-line sq-list-line--2" x1="8" y1="12" x2="21" y2="12" />
      <line className="sq-list-line sq-list-line--3" x1="8" y1="18" x2="21" y2="18" />
      <circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SquirrelRunIcon({
  size = 16,
  direction = 'right',
}: {
  size?: number;
  direction?: 'left' | 'right';
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`sq-squirrel-run sq-squirrel-run--${direction}`}
      aria-hidden="true"
    >
      <g transform={direction === 'left' ? 'translate(24, 0) scale(-1, 1)' : undefined}>
        {/* Fluffy curled tail */}
        <path d="M8 14c-3.5 0-5.5-2.5-5-5.5.4-2.3 2.5-3.5 4.2-2.2 1 .8 1.2 2.2.5 3.3" />
        {/* Body & head */}
        <path d="M8 14c2.5-2.2 5.5-2.5 8-1.5 1.5.6 2.5 1.2 3.5.5.6-.4 1-1.2.8-2-.2-.8-1-1.3-1.8-1.2l-.8-1.8-1.2 1.2" />
        {/* Running legs */}
        <path d="M10 14.5l-2.5 4" />
        <path d="M15.5 14l3 3.5" />
        {/* Eye */}
        <circle cx="18.2" cy="11.2" r="0.6" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}

/** Two overlapping acorns stacked diagonally for Duplicates cleanup. */
export function DuplicateAcornsIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Back/upper acorn */}
      <path d="M9 2.5c0 .9.3 1.4.8 1.8" />
      <path d="M4.5 8c0-2 1.9-3.3 4.5-3.3s4.5 1.3 4.5 3.3H4.5Z" />
      <path d="M5.4 8.4c0 2.5.9 4.5 2.4 5.7" />
      {/* Front/lower acorn overlapping */}
      <path d="M15 7.5c0 .9.3 1.4.8 1.8" />
      <path d="M10.5 13c0-2 1.9-3.3 4.5-3.3s4.5 1.3 4.5 3.3h-9Z" />
      <path d="M11.4 13.4c0 3.3 1.6 5.4 3.6 6.6 2-1.2 3.6-3.3 3.6-6.6" />
    </svg>
  );
}

/** Single acorn split down the middle with a zigzag fracture line for Dead Links. */
export function CrackedAcornIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Stem */}
      <path d="M12 2.5c0 1.4.4 2.2 1.2 2.8" />
      {/* Cap */}
      <path d="M5 10.5c0-3.2 3.1-5.2 7-5.2s7 2 7 5.2H5Z" />
      {/* Nut body */}
      <path d="M6.4 11.2c0 5.3 2.5 8.5 5.6 10.3 3.1-1.8 5.6-5 5.6-10.3" />
      {/* Zigzag crack */}
      <path d="M12.2 5.4 10.8 9.2l2.6 2.1-2.2 3.4 1.8 2.4-1 4.2" />
    </svg>
  );
}

const SAFE_IMAGE_DATA_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

export function NodeIcon({
  itemType,
  iconToken,
  size = 14,
  open = false,
}: {
  itemType: 'folder' | 'list';
  iconToken?: string | null;
  size?: number;
  open?: boolean;
}) {
  if (iconToken && SAFE_IMAGE_DATA_RE.test(iconToken)) {
    return (
      <img
        src={iconToken}
        alt=""
        width={size}
        height={size}
        className="sq-custom-node-icon"
      />
    );
  }
  return itemType === 'folder' ? (
    <FolderLineIcon size={size} open={open} />
  ) : (
    <ListLineIcon size={size} />
  );
}

/**
 * Center-crops and scales any uploaded image to a 64x64 data URL so custom
 * stash/collection icons stay crisp, fast, and safely bounded under 32 KiB.
 */
export async function processIconFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = objectUrl;
    });

    const targetSize = 64;
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    const side = Math.min(img.width, img.height);
    const sx = Math.floor((img.width - side) / 2);
    const sy = Math.floor((img.height - side) / 2);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

    let dataUrl = canvas.toDataURL('image/png');
    if (dataUrl.length > 30000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    }
    if (!SAFE_IMAGE_DATA_RE.test(dataUrl) || dataUrl.length > 32768) {
      throw new Error('Icon image is too large even after resizing.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
