import type { Paginated } from '@obnovimo/shared';

interface PageRequest {
  page: number;
  pageSize: number;
}

export function pageOf({ page, pageSize }: PageRequest): { skip: number; take: number } {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

export function toPage<T>(
  items: T[],
  total: number,
  { page, pageSize }: PageRequest,
): Paginated<T> {
  return { items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) };
}
