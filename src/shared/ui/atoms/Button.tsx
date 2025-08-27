import * as React from 'react'

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary'
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  const base = 'px-3 py-2 rounded text-sm font-medium focus:outline-none focus:ring'
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-black text-white hover:bg-neutral-800',
    secondary: 'bg-white text-black border border-neutral-300 hover:bg-neutral-50',
  }
  return <button className={[base, variants[variant], className].join(' ')} {...props} />
}
