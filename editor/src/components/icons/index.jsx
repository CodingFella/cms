// editor/src/components/icons/index.js
//
// All icons accept a `className` prop for sizing via Tailwind (e.g. className="w-4 h-4").
// All use fill="currentColor" so color is inherited from parent text-* classes.

export function DragHandle({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 320 512"
      fill="currentColor"
      className={className}
    >
      <path d="M128 64A64 64 0 1 0 0 64 64 64 0 1 0 128 64zm0 192a64 64 0 1 0 -128 0 64 64 0 1 0 128 0zM0 448c0 35.3 28.7 64 64 64s64-28.7 64-64-28.7-64-64-64-64 28.7-64 64zM320 64a64 64 0 1 0 -128 0 64 64 0 1 0 128 0zM192 256a64 64 0 1 0 128 0 64 64 0 1 0 -128 0zM320 448c0-35.3-28.7-64-64-64s-64 28.7-64 64 28.7 64 64 64 64-28.7 64-64z" />
    </svg>
  );
}

export function ChevronRight({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 8 13"
      fill="currentColor"
      className={className}
    >
      <path d="M7.77747 5.92618C8.08997 6.24357 8.08997 6.759 7.77747 7.07638L2.97747 11.9514C2.66497 12.2688 2.15747 12.2688 1.84497 11.9514C1.53247 11.634 1.53247 11.1186 1.84497 10.8012L6.07997 6.50001L1.84747 2.19884C1.53497 1.88146 1.53497 1.36603 1.84747 1.04865C2.15997 0.731262 2.66747 0.731262 2.97997 1.04865L7.77997 5.92365L7.77747 5.92618Z" />
    </svg>
  );
}

export function ChevronDown({ className = '' }) {
  // Rotated chevron-right — same path, rotated viewBox
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 12 7"
      fill="currentColor"
      className={className}
    >
      <path d="M6.26333 6.16688C5.94595 6.47938 5.43052 6.47938 5.11313 6.16688L0.238134 1.36688C-0.0792484 1.05437 -0.0792484 0.546875 0.238134 0.234375C0.555517 -0.078125 1.07095 -0.078125 1.38833 0.234375L5.6895 4.46938L9.99067 0.236875C10.3081 -0.075625 10.8235 -0.075625 11.1409 0.236875C11.4583 0.549375 11.4583 1.05687 11.1409 1.36937L6.26587 6.16938L6.26333 6.16688Z" />
    </svg>
  );
}

export function TrashIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 12 14"
      fill="currentColor"
      className={className}
    >
      <path d="M3.66161 0.161328C3.77946 -0.196875 4.10625 -0.4375 4.47589 -0.4375H7.52679C7.89643 -0.4375 8.22321 -0.196875 8.34107 0.161328L8.57143 0.875H11.1429C11.617 0.875 12 1.26602 12 1.75C12 2.23398 11.617 2.625 11.1429 2.625H0.857143C0.383036 2.625 0 2.23398 0 1.75C0 1.26602 0.383036 0.875 0.857143 0.875H3.42857L3.66161 0.161328ZM0.857143 3.9375H11.1429V12.25C11.1429 13.2152 10.3741 14 9.42857 14H2.57143C1.62589 14 0.857143 13.2152 0.857143 12.25V3.9375ZM3.21429 5.6875C2.85804 5.6875 2.57143 5.98008 2.57143 6.34375V11.5938C2.57143 11.9574 2.85804 12.25 3.21429 12.25C3.57054 12.25 3.85714 11.9574 3.85714 11.5938V6.34375C3.85714 5.98008 3.57054 5.6875 3.21429 5.6875ZM6 5.6875C5.64375 5.6875 5.35714 5.98008 5.35714 6.34375V11.5938C5.35714 11.9574 5.64375 12.25 6 12.25C6.35625 12.25 6.64286 11.9574 6.64286 11.5938V6.34375C6.64286 5.98008 6.35625 5.6875 6 5.6875ZM8.78571 5.6875C8.42946 5.6875 8.14286 5.98008 8.14286 6.34375V11.5938C8.14286 11.9574 8.42946 12.25 8.78571 12.25C9.14196 12.25 9.42857 11.9574 9.42857 11.5938V6.34375C9.42857 5.98008 9.14196 5.6875 8.78571 5.6875Z" />
    </svg>
  );
}

export function MoreIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 12 3"
      fill="currentColor"
      className={className}
    >
      <path d="M0 1.42188C0 1.04477 0.158035 0.683111 0.43934 0.416458C0.720644 0.149804 1.10218 0 1.5 0C1.89782 0 2.27936 0.149804 2.56066 0.416458C2.84196 0.683111 3 1.04477 3 1.42188C3 1.79898 2.84196 2.16064 2.56066 2.42729C2.27936 2.69395 1.89782 2.84375 1.5 2.84375C1.10218 2.84375 0.720644 2.69395 0.43934 2.42729C0.158035 2.16064 0 1.79898 0 1.42188ZM4.5 1.42188C4.5 1.04477 4.65804 0.683111 4.93934 0.416458C5.22064 0.149804 5.60218 0 6 0C6.39782 0 6.77936 0.149804 7.06066 0.416458C7.34197 0.683111 7.5 1.04477 7.5 1.42188C7.5 1.79898 7.34197 2.16064 7.06066 2.42729C6.77936 2.69395 6.39782 2.84375 6 2.84375C5.60218 2.84375 5.22064 2.69395 4.93934 2.42729C4.65804 2.16064 4.5 1.79898 4.5 1.42188ZM10.5 0C10.8978 0 11.2794 0.149804 11.5607 0.416458C11.842 0.683111 12 1.04477 12 1.42188C12 1.79898 11.842 2.16064 11.5607 2.42729C11.2794 2.69395 10.8978 2.84375 10.5 2.84375C10.1022 2.84375 9.72064 2.69395 9.43934 2.42729C9.15804 2.16064 9 1.79898 9 1.42188C9 1.04477 9.15804 0.683111 9.43934 0.416458C9.72064 0.149804 10.1022 0 10.5 0Z" />
    </svg>
  );
}

export function LayoutIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 448 512"
      fill="currentColor"
      className={className}
    >
      <path d="M384 80c8.8 0 16 7.2 16 16l0 64-352 0 0-64c0-8.8 7.2-16 16-16l320 0zM0 160L0 416c0 35.3 28.7 64 64 64l320 0c35.3 0 64-28.7 64-64l0-320c0-35.3-28.7-64-64-64L64 32C28.7 32 0 60.7 0 96l0 64zM400 416c0 8.8-7.2 16-16 16l-224 0 0-224 240 0 0 208zM112 432l-48 0c-8.8 0-16-7.2-16-16l0-208 64 0 0 224z" />
    </svg>
  );
}

export function GridIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 448 512"
      fill="currentColor"
      className={className}
    >
      <path d="M384 80c8.8 0 16 7.2 16 16l0 64-352 0 0-64c0-8.8 7.2-16 16-16l320 0zM0 160L0 416c0 35.3 28.7 64 64 64l320 0c35.3 0 64-28.7 64-64l0-320c0-35.3-28.7-64-64-64L64 32C28.7 32 0 60.7 0 96l0 64zM400 416c0 8.8-7.2 16-16 16l-224 0 0-224 240 0 0 208zM112 432l-48 0c-8.8 0-16-7.2-16-16l0-208 64 0 0 224z" />
    </svg>
  );
}

export function EyeIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 10 8"
      fill="currentColor"
      className={className}
    >
      <path
        d="M5.00008 0C3.5973 0 2.47404 0.646875 1.65633 1.4168C0.843831 2.18145 0.300429 3.09375 0.041748 3.72129C-0.0155436 3.86016 -0.0155436 4.01484 0.041748 4.15371C0.300429 4.78125 0.843831 5.69531 1.65633 6.4582C2.47404 7.22637 3.5973 7.875 5.00008 7.875C6.40286 7.875 7.52612 7.22813 8.34383 6.4582C9.15633 5.69355 9.69973 4.78125 9.95842 4.15371C10.0157 4.01484 10.0157 3.86016 9.95842 3.72129C9.69973 3.09375 9.15633 2.17969 8.34383 1.4168C7.52612 0.648633 6.40286 0 5.00008 0ZM2.50008 3.9375C2.50008 3.26617 2.76347 2.62234 3.23231 2.14764C3.70116 1.67293 4.33704 1.40625 5.00008 1.40625C5.66312 1.40625 6.29901 1.67293 6.76785 2.14764C7.23669 2.62234 7.50008 3.26617 7.50008 3.9375C7.50008 4.60883 7.23669 5.25266 6.76785 5.72736C6.29901 6.20207 5.66312 6.46875 5.00008 6.46875C4.33704 6.46875 3.70116 6.20207 3.23231 5.72736C2.76347 5.25266 2.50008 4.60883 2.50008 3.9375ZM5.00008 2.8125C5.00008 3.43301 4.50182 3.9375 3.88897 3.9375C3.68932 3.9375 3.50182 3.88477 3.33862 3.78984C3.32126 3.98145 3.33689 4.17832 3.38897 4.37344C3.62682 5.27344 4.54175 5.80781 5.43064 5.56699C6.31953 5.32617 6.8473 4.3998 6.60946 3.4998C6.39765 2.69648 5.64592 2.18496 4.85425 2.25527C4.94626 2.41875 5.00008 2.60859 5.00008 2.8125Z"
      />
    </svg>
  );
}

export function SearchIcon({ className = '' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="currentColor"
      stroke="currentColor"
      className={className}
    >
      <path d="M6.5 0.5C9.81448 0.5 12.5 3.18552 12.5 6.5C12.5 7.90841 12.0154 9.20285 11.2051 10.2236L10.9277 10.5723L15.4277 15.0723C15.5273 15.1718 15.5246 15.329 15.4297 15.4229C15.3273 15.5241 15.1687 15.5192 15.0771 15.4268L15.0752 15.4238L10.8877 11.2432L10.5723 10.9287L10.2236 11.2051C9.20285 12.0154 7.90841 12.5 6.5 12.5C3.18552 12.5 0.5 9.81448 0.5 6.5C0.5 3.18552 3.18552 0.5 6.5 0.5ZM6.5 1C5.04131 1 3.64278 1.57988 2.61133 2.61133C1.57988 3.64278 1 5.04131 1 6.5C1 7.95869 1.57988 9.35722 2.61133 10.3887C3.64278 11.4201 5.04131 12 6.5 12C7.95869 12 9.35722 11.4201 10.3887 10.3887C11.4201 9.35722 12 7.95869 12 6.5C12 5.04131 11.4201 3.64278 10.3887 2.61133C9.35722 1.57988 7.95869 1 6.5 1Z" />
    </svg>
  );
}

export function CircleDot({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="currentColor"
      className={className}
    >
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

export function AlignLeftIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      stroke="currentColor"
      strokeWidth="56"
      strokeLinecap="round"
      className={className}
    >
      <path d="M48 80h416M48 197h240M48 315h416M48 432h240" />
    </svg>
  );
}

export function AlignCenterIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      stroke="currentColor"
      strokeWidth="56"
      strokeLinecap="round"
      className={className}
    >
      <path d="M48 80h416M136 197h240M48 315h416M136 432h240" />
    </svg>
  );
}

export function BulletListIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="currentColor"
      className={className}
    >
      <path d="M64 144a48 48 0 1 0 0-96 48 48 0 1 0 0 96zM192 64c-17.7 0-32 14.3-32 32s14.3 32 32 32l288 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L192 64zm0 160c-17.7 0-32 14.3-32 32s14.3 32 32 32l288 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-288 0zm0 160c-17.7 0-32 14.3-32 32s14.3 32 32 32l288 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-288 0zM64 464a48 48 0 1 0 0-96 48 48 0 1 0 0 96zm48-208a48 48 0 1 0 -96 0 48 48 0 1 0 96 0z" />
    </svg>
  );
}

export function OrderedListIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="currentColor"
      className={className}
    >
      <path d="M24 56c0-13.3 10.7-24 24-24l32 0c13.3 0 24 10.7 24 24l0 120 16 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-80 0c-13.3 0-24-10.7-24-24s10.7-24 24-24l16 0 0-96-8 0C34.7 80 24 69.3 24 56zM86.7 341.2c-6.5-7.4-18.3-6.9-24 1.2l-11.2 15.7c-7.7 10.8-22.7 13.3-33.5 5.6s-13.3-22.7-5.6-33.5l11.1-15.6c23.7-33.2 72.3-35.6 99.2-4.9c21.3 24.4 20.8 60.9-1.1 84.7L86.8 432l33.2 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-88 0c-9.5 0-18.2-5.6-22-14.4s-2.1-18.9 4.3-25.9l72-78c5.3-5.8 5.4-14.6 .3-20.5zM224 64l256 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-256 0c-17.7 0-32-14.3-32-32s14.3-32 32-32zm0 160l256 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-256 0c-17.7 0-32-14.3-32-32s14.3-32 32-32zm0 160l256 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-256 0c-17.7 0-32-14.3-32-32s14.3-32 32-32z" />
    </svg>
  );
}

export function BlockquoteIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 448 512"
      fill="currentColor"
      className={className}
    >
      <path d="M0 216C0 149.7 53.7 96 120 96l8 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-8 0c-30.9 0-56 25.1-56 56l0 8 64 0c35.3 0 64 28.7 64 64l0 64c0 35.3-28.7 64-64 64l-64 0c-35.3 0-64-28.7-64-64l0-32 0-32 0-72zm256 0c0-66.3 53.7-120 120-120l8 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-8 0c-30.9 0-56 25.1-56 56l0 8 64 0c35.3 0 64 28.7 64 64l0 64c0 35.3-28.7 64-64 64l-64 0c-35.3 0-64-28.7-64-64l0-32 0-32 0-72z" />
    </svg>
  );
}

export function HeadingIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M3.5 2.5v11M12.5 2.5v11M3.5 8h9" />
    </svg>
  );
}

export function LinkIcon({ className = '' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 640 512"
      fill="currentColor"
      className={className}
    >
      <path d="M579.8 267.7c56.5-56.5 56.5-148 0-204.5c-50-50-128.8-56.5-186.3-15.4l-1.6 1.1c-14.4 10.3-17.7 30.3-7.4 44.6s30.3 17.7 44.6 7.4l1.6-1.1c32.1-22.9 76-19.3 103.8 8.6c31.5 31.5 31.5 82.5 0 114L422.3 334.8c-31.5 31.5-82.5 31.5-114 0c-27.9-27.9-31.5-71.8-8.6-103.8l1.1-1.6c10.3-14.4 6.9-34.4-7.4-44.6s-34.4-6.9-44.6 7.4l-1.1 1.6C206.5 251.2 213 330 263 380c56.5 56.5 148 56.5 204.5 0L579.8 267.7zM60.2 244.3c-56.5 56.5-56.5 148 0 204.5c50 50 128.8 56.5 186.3 15.4l1.6-1.1c14.4-10.3 17.7-30.3 7.4-44.6s-30.3-17.7-44.6-7.4l-1.6 1.1c-32.1 22.9-76 19.3-103.8-8.6C74 372 74 321 105.5 289.5L217.7 177.2c31.5-31.5 82.5-31.5 114 0c27.9 27.9 31.5 71.8 8.6 103.9l-1.1 1.6c-10.3 14.4-6.9 34.4 7.4 44.6s34.4 6.9 44.6-7.4l1.1-1.6C433.5 260.8 427 182 377 132c-56.5-56.5-148-56.5-204.5 0L60.2 244.3z" />
    </svg>
  );
}

export function PlusCircleIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      <circle cx="10" cy="10" r="9.5" />
      <path d="M10 6v8M6 10h8" />
    </svg>
  );
}

export function PageIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 12 14" fill="none" stroke="currentColor" strokeWidth="1.2" className={className} aria-hidden="true">
      <path d="M.6 1.6a1 1 0 011-1h5.6l4.2 4.2v7.6a1 1 0 01-1 1H1.6a1 1 0 01-1-1zM7 .8V5h4.2" />
    </svg>
  );
}

export function PlusIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" className={className} aria-hidden="true">
      <path d="M6 1v10M1 6h10" />
    </svg>
  );
}

export function InfoIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      <circle cx="10" cy="10" r="9.5" />
      <path d="M10 9v5.5" strokeWidth="1.5" />
      <circle cx="10" cy="6" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function MenuIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 12" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      <path d="M0 .5h16M0 6h16M0 11.5h16" />
    </svg>
  );
}

export function ArrowUpIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 14 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
      <path d="M7 14V2M2.5 6.5L7 2l4.5 4.5" />
    </svg>
  );
}

export function ArrowDownIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 14 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true">
      <path d="M7 2v12M2.5 9.5L7 14l4.5-4.5" />
    </svg>
  );
}

export function CloseIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      <path d="M2 2l12 12M14 2L2 14" />
    </svg>
  );
}

export function FitWidthIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      <path d="M1.5 8h13M4.5 5l-3 3 3 3M11.5 5l3 3-3 3" />
    </svg>
  );
}

export function ImageIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      <rect x="1.5" y="2.5" width="13" height="11" rx="1" />
      <circle cx="5.25" cy="6" r="1.25" />
      <path d="M1.5 11.5l3.5-3 2.5 2 3-3.5 4 4" />
    </svg>
  );
}

export function DesktopIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      <rect x="1.5" y="2.5" width="13" height="8.5" rx="1" />
      <path d="M5 13.5h6M8 11v2.5" />
    </svg>
  );
}

export function TabletIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      <rect x="3" y="1.5" width="10" height="13" rx="1" />
      <path d="M7 12.5h2" />
    </svg>
  );
}

export function PhoneIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      <rect x="4.5" y="1.5" width="7" height="13" rx="1" />
      <path d="M7.2 12.5h1.6" />
    </svg>
  );
}

export function ExternalLinkIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" className={className} aria-hidden="true">
      <path d="M13.5 9v3.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1H7M13.5 2.5l-6 6M10 2.5h3.5V6" />
    </svg>
  );
}

export function EditIcon({ className = '' }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M2.5 13.5l.7-3 7.7-7.7a1.3 1.3 0 011.8 0l.5.5a1.3 1.3 0 010 1.8l-7.7 7.7z" />
    </svg>
  );
}
