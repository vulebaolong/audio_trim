import type { ComponentProps, ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export function IconButton({
  label,
  children,
  className = '',
  ...props
}: ComponentProps<'button'> & { label: string }) {
  return (
    <button type="button" className={'icon-button ' + className} aria-label={label} title={label} {...props}>
      {children}
    </button>
  )
}

export function Slider({
  label,
  min,
  max,
  value,
  step = 1,
  disabled,
  onChange,
}: {
  label: string
  min: number
  max: number
  value: number
  step?: number
  disabled?: boolean
  onChange: (value: number) => void
}) {
  const percent = ((value - min) / (max - min)) * 100
  return (
    <input
      type="range"
      className="slider"
      aria-label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      style={{ background: `linear-gradient(to right, currentColor ${percent}%, var(--color-track) ${percent}%)` }}
      onChange={(e) => onChange(e.target.valueAsNumber)}
    />
  )
}

export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      className="panel modal"
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="modal-body">
        <div className="mb-5 flex items-center justify-between gap-2">
          <h2>{title}</h2>
          <IconButton label="Đóng" onClick={close}>
            <X />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  )
}
