/** Chiều sắp xếp: A-Z, Z-A; null là thứ tự mặc định. */
export type SortDir = 'asc' | 'desc' | null;

/** Bấm lần lượt: mặc định → A-Z → Z-A → mặc định. */
export function nextSort(dir: SortDir): SortDir {
  return dir === null ? 'asc' : dir === 'asc' ? 'desc' : null;
}

/** So sánh chuỗi tiếng Việt cho sắp xếp phía client. */
export function compareText(
  a: string | null | undefined,
  b: string | null | undefined,
  dir: SortDir,
) {
  const r = (a ?? '').localeCompare(b ?? '', 'vi', { sensitivity: 'base', numeric: true });
  return dir === 'desc' ? -r : r;
}

/** Sắp xếp theo một cột tại một thời điểm; null là thứ tự mặc định. */
export type SortState<K extends string> = { key: K; dir: 'asc' | 'desc' } | null;

/** Bấm vào cột `key`: cột khác → A-Z; cùng cột: A-Z → Z-A → bỏ sắp xếp. */
export function toggleSort<K extends string>(state: SortState<K>, key: K): SortState<K> {
  if (state?.key !== key) return { key, dir: 'asc' };
  return state.dir === 'asc' ? { key, dir: 'desc' } : null;
}

/** Chiều sắp xếp của cột `key` (null nếu không sắp xếp theo cột này). */
export function sortDirOf<K extends string>(state: SortState<K>, key: K): SortDir {
  return state?.key === key ? state.dir : null;
}
