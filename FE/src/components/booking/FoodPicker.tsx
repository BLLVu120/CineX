import { Minus, Plus, Popcorn } from 'lucide-react';
import type { Food } from '@/models/types';
import { cn } from '@/utils/cn';
import { formatCurrency } from '@/utils/format';
import { imageUrl } from '@/utils/media';

interface FoodPickerProps {
  foods: Food[];
  quantities: Record<number, number>;
  onChange: (foodId: number, quantity: number) => void;
  /** Tổng số món còn được thêm (BE giới hạn 20 món mỗi đơn). */
  remaining: number;
}

export function FoodPicker({ foods, quantities, onChange, remaining }: FoodPickerProps) {
  if (!foods.length) return <p className="py-10 text-center text-muted">Hiện chưa có món nào.</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {foods.map((food) => {
        const qty = quantities[food.id] ?? 0;
        const stock = food.stock ?? 0;
        const outOfStock = stock <= 0;
        const max = Math.min(20, stock);
        return (
          <div
            key={food.id}
            className={cn(
              'flex gap-4 rounded-2xl border bg-surface-raised p-3 transition',
              qty > 0 ? 'border-primary/60 bg-primary/[0.06]' : 'border-border',
              outOfStock && 'opacity-50',
            )}
          >
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-contrast/5">
              {imageUrl(food.image) ? (
                <img
                  src={imageUrl(food.image)}
                  alt={food.name ?? ''}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted">
                  <Popcorn className="h-8 w-8" />
                </div>
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <h4 className="line-clamp-2 font-semibold">{food.name}</h4>
              <p className="mt-1 font-display font-bold text-gold">{formatCurrency(food.price)}</p>
              <div className="mt-auto flex items-center justify-between pt-2">
                {outOfStock ? (
                  <span className="text-xs font-semibold text-danger">Hết hàng</span>
                ) : (
                  <div className="flex items-center gap-1 rounded-xl bg-contrast/5 p-1">
                    <button
                      type="button"
                      onClick={() => onChange(food.id, qty - 1)}
                      disabled={qty <= 0}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-border-strong text-ink-soft transition hover:border-ink-soft hover:bg-contrast/10 disabled:opacity-40"
                      aria-label={`Bớt ${food.name}`}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold" aria-live="polite">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChange(food.id, qty + 1)}
                      disabled={qty >= max || remaining <= 0}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground transition hover:bg-primary-hover disabled:opacity-30"
                      aria-label={`Thêm ${food.name}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
