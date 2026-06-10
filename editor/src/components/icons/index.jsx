// editor/src/components/icons/index.js
//
// All icons accept a `className` prop for sizing via Tailwind (e.g. className="w-4 h-4").
// All use fill="currentColor" so color is inherited from parent text-* classes.

export function DragHandle({ className = '' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 512" fill="currentColor" className={className}>
      <path d="M128 64A64 64 0 1 0 0 64 64 64 0 1 0 128 64zm0 192a64 64 0 1 0 -128 0 64 64 0 1 0 128 0zM0 448c0 35.3 28.7 64 64 64s64-28.7 64-64-28.7-64-64-64-64 28.7-64 64zM320 64a64 64 0 1 0 -128 0 64 64 0 1 0 128 0zM192 256a64 64 0 1 0 128 0 64 64 0 1 0 -128 0zM320 448c0-35.3-28.7-64-64-64s-64 28.7-64 64 28.7 64 64 64 64-28.7 64-64z" />
    </svg>
  );
}

export function ChevronRight({ className = '' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 512" fill="currentColor" className={className}>
      <path d="M311.1 233.4c12.5 12.5 12.5 32.8 0 45.3l-192 192c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3L243.2 256 73.9 86.6c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l192 192z" />
    </svg>
  );
}

export function ChevronDown({ className = '' }) {
  // Rotated chevron-right — same path, rotated viewBox
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 320" fill="currentColor" className={className}>
      <path d="M233.4 311.1c12.5 12.5 32.8 12.5 45.3 0l192-192c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 243.2 86.6 73.9c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l192 192z" />
    </svg>
  );
}

export function TrashIcon({ className = '' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" fill="currentColor" className={className}>
      <path d="M136.7 5.9C141.1-7.2 153.3-16 167.1-16l113.9 0c13.8 0 26 8.8 30.4 21.9L320 32 416 32c17.7 0 32 14.3 32 32s-14.3 32-32 32L32 96C14.3 96 0 81.7 0 64S14.3 32 32 32l96 0 8.7-26.1zM32 144l384 0 0 304c0 35.3-28.7 64-64 64L96 512c-35.3 0-64-28.7-64-64l0-304zm88 64c-13.3 0-24 10.7-24 24l0 192c0 13.3 10.7 24 24 24s24-10.7 24-24l0-192c0-13.3-10.7-24-24-24zm104 0c-13.3 0-24 10.7-24 24l0 192c0 13.3 10.7 24 24 24s24-10.7 24-24l0-192c0-13.3-10.7-24-24-24zm104 0c-13.3 0-24 10.7-24 24l0 192c0 13.3 10.7 24 24 24s24-10.7 24-24l0-192c0-13.3-10.7-24-24-24z" />
    </svg>
  );
}

export function MoreIcon({ className = '' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" fill="currentColor" className={className}>
      <path d="M0 256a56 56 0 1 1 112 0 56 56 0 1 1 -112 0zm168 0a56 56 0 1 1 112 0 56 56 0 1 1 -112 0zm224-56a56 56 0 1 1 0 112 56 56 0 1 1 0-112z" />
    </svg>
  );
}

export function CopyIcon({ className = '' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" fill="currentColor" className={className}>
      <path d="M384 80c8.8 0 16 7.2 16 16l0 64-352 0 0-64c0-8.8 7.2-16 16-16l320 0zM0 160L0 416c0 35.3 28.7 64 64 64l320 0c35.3 0 64-28.7 64-64l0-320c0-35.3-28.7-64-64-64L64 32C28.7 32 0 60.7 0 96l0 64zM400 416c0 8.8-7.2 16-16 16l-224 0 0-224 240 0 0 208zM112 432l-48 0c-8.8 0-16-7.2-16-16l0-208 64 0 0 224z" />
    </svg>
  );
}

export function GridIcon({ className = '' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" fill="currentColor" className={className}>
      <path d="M384 80c8.8 0 16 7.2 16 16l0 64-352 0 0-64c0-8.8 7.2-16 16-16l320 0zM0 160L0 416c0 35.3 28.7 64 64 64l320 0c35.3 0 64-28.7 64-64l0-320c0-35.3-28.7-64-64-64L64 32C28.7 32 0 60.7 0 96l0 64zM400 416c0 8.8-7.2 16-16 16l-224 0 0-224 240 0 0 208zM112 432l-48 0c-8.8 0-16-7.2-16-16l0-208 64 0 0 224z" />
    </svg>
  );
}

export function EyeIcon({ className = '' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 576 512" fill="currentColor" className={className}>
      <path d="M288 32c-80.8 0-145.5 36.8-192.6 80.6-46.8 43.5-78.1 95.4-93 131.1-3.3 7.9-3.3 16.7 0 24.6 14.9 35.7 46.2 87.7 93 131.1 47.1 43.7 111.8 80.6 192.6 80.6s145.5-36.8 192.6-80.6c46.8-43.5 78.1-95.4 93-131.1 3.3-7.9 3.3-16.7 0-24.6-14.9-35.7-46.2-87.7-93-131.1-47.1-43.7-111.8-80.6-192.6-80.6zM144 256a144 144 0 1 1 288 0 144 144 0 1 1 -288 0zm144-64c0 35.3-28.7 64-64 64-11.5 0-22.3-3-31.7-8.4-1 10.9-.1 22.1 2.9 33.2 13.7 51.2 66.4 81.6 117.6 67.9s81.6-66.4 67.9-117.6c-12.2-45.7-55.5-74.8-101.1-70.8 5.3 9.3 8.4 20.1 8.4 31.7z" />
    </svg>
  );
}

export function SearchIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" stroke="currentColor" className={className}>
      <path d="M6.5 0.5C9.81448 0.5 12.5 3.18552 12.5 6.5C12.5 7.90841 12.0154 9.20285 11.2051 10.2236L10.9277 10.5723L15.4277 15.0723C15.5273 15.1718 15.5246 15.329 15.4297 15.4229C15.3273 15.5241 15.1687 15.5192 15.0771 15.4268L15.0752 15.4238L10.8877 11.2432L10.5723 10.9287L10.2236 11.2051C9.20285 12.0154 7.90841 12.5 6.5 12.5C3.18552 12.5 0.5 9.81448 0.5 6.5C0.5 3.18552 3.18552 0.5 6.5 0.5ZM6.5 1C5.04131 1 3.64278 1.57988 2.61133 2.61133C1.57988 3.64278 1 5.04131 1 6.5C1 7.95869 1.57988 9.35722 2.61133 10.3887C3.64278 11.4201 5.04131 12 6.5 12C7.95869 12 9.35722 11.4201 10.3887 10.3887C11.4201 9.35722 12 7.95869 12 6.5C12 5.04131 11.4201 3.64278 10.3887 2.61133C9.35722 1.57988 7.95869 1 6.5 1Z" />
    </svg>
  );
}

export function CircleDot({ className = '' }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor" className={className}>
      <path d="M0 256a256 256 0 1 1 512 0 256 256 0 1 1 -512 0z" />
    </svg>
  );
}

export function FolderIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 32 26" fill="currentColor" className={className}>
      <path d="M2 4a2 2 0 012-2h8l2 3h12a2 2 0 012 2v15a2 2 0 01-2 2H4a2 2 0 01-2-2V4z" />
    </svg>
  );
}