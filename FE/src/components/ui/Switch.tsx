import { cn } from '@/utils/cn';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  id?: string;
}

export function Switch({ checked, onChange, label, disabled, id }: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-contrast/15',
      )}
    >
      {/* Núm tròn cao bằng rãnh, viền trong suốt 2px làm khoảng hở: hai bên luôn bằng nhau ở mọi tỉ lệ màn hình. */}
      <span
        className={cn(
          'inline-block h-6 w-6 rounded-full border-2 border-transparent bg-contrast bg-clip-padding transition',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  );
}
