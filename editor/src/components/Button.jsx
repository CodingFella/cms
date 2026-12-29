// editor/src/components/Button.jsx

const VARIANTS = {
  primary: 'bg-ink text-white hover:bg-ink-muted',
  secondary: 'border border-line-control hover:border-ink-faint',
  danger: 'bg-danger-ink text-white hover:bg-danger-ink/85',
};

/**
 * Button - the editor's standard button. Renders a link when given `href`.
 *
 * @param {'primary'|'secondary'|'danger'} [variant]
 */
export default function Button({ variant = 'primary', href, className = '', ...props }) {
  const Tag = href ? 'a' : 'button';
  return (
    <Tag
      type={href ? undefined : 'button'}
      href={href}
      className={`inline-flex h-8 shrink-0 items-center justify-center rounded-control px-3 whitespace-nowrap
        transition-colors disabled:cursor-not-allowed disabled:bg-panel-active disabled:text-ink-faint
        ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}
