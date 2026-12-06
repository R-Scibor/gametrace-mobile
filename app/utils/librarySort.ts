import type { GameSort, SortOrder } from '../types/api';

export type LibraryTab = 'all' | 'review' | 'other';

export function getDefaultSortOrder(sort: GameSort): SortOrder {
  return sort === 'name' ? 'asc' : 'desc';
}

export function toggleOrder(order: SortOrder): SortOrder {
  return order === 'asc' ? 'desc' : 'asc';
}

export function tabQuery(tab: LibraryTab): { inLibrary?: boolean; status?: 'NEEDS_REVIEW' } {
  if (tab === 'review') return { status: 'NEEDS_REVIEW' };
  if (tab === 'other') return { inLibrary: false };
  return {};
}
