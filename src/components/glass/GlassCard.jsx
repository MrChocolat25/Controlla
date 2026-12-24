/** GlassCard — surface Liquid Glass de base. `onClick` la rend tactile (effet d'appui 0.97). */
export default function GlassCard({ children, className = '', onClick, glow, style, as, ...rest }) {
  const Tag = as || (onClick ? 'button' : 'div')
  const cls = `glass ${glow ? 'glass-glow' : ''} ${onClick ? 'press block w-full text-left' : ''} ${className}`
  return (
    <Tag className={cls} onClick={onClick} style={glow ? { '--glow': glow, ...style } : style} {...rest}>
      {children}
    </Tag>
  )
}
