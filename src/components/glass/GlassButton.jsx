/** GlassButton — variants: primary | glass | danger | ghost ; size: md | sm */
export default function GlassButton({ variant = 'glass', size = 'md', icon: Icon, children, className = '', type = 'button', ...rest }) {
  return (
    <button type={type} className={`btn btn-${variant} ${size === 'sm' ? 'btn-sm' : ''} ${className}`} {...rest}>
      {Icon && <Icon size={size === 'sm' ? 16 : 18} strokeWidth={2.3} aria-hidden />}
      {children}
    </button>
  )
}

export function IconButton({ icon: Icon, label, small, className = '', ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} className={`icon-btn ${small ? 'icon-btn-sm' : ''} ${className}`} {...rest}>
      <Icon size={small ? 17 : 20} strokeWidth={2.2} aria-hidden />
    </button>
  )
}
