import { describe, expect, it } from 'vitest';

import { useFilteredRequests, type FilterState, type RequestMethodFilter } from './use-filtered-requests';

interface TestItem {
  doc: {
    name: string;
    description: string;
    url?: string;
    method?: string;
    _id: string;
    type: 'Request' | 'RequestGroup';
  };
  ancestors?: string[];
  hidden: boolean;
  collapsed: boolean;
}

function createTestItem(
  id: string,
  name: string,
  type: 'Request' | 'RequestGroup',
  method?: string,
  ancestors?: string[]
): TestItem {
  return {
    doc: {
      _id: id,
      name,
      description: '',
      url: type === 'Request' ? `http://localhost/${id}` : undefined,
      method,
      type,
    },
    ancestors,
    hidden: false,
    collapsed: false,
  };
}

describe('useFilteredRequests', () => {
  it('returns original list when no filter is applied', () => {
    const items: TestItem[] = [
      createTestItem('1', 'Request 1', 'Request', 'GET'),
      createTestItem('2', 'Request 2', 'Request', 'POST'),
    ];

    const filter: FilterState = { searchText: '', methodFilter: null };
    const { filtered, matchedIds, ancestorIdsOfMatches } = useFilteredRequests(items, filter);

    expect(filtered).toEqual(items);
    expect(matchedIds.size).toBe(0);
    expect(ancestorIdsOfMatches.size).toBe(0);
  });

  it('filters by search text (case-insensitive)', () => {
    const items: TestItem[] = [
      createTestItem('1', 'Get Users', 'Request', 'GET'),
      createTestItem('2', 'Create User', 'Request', 'POST'),
      createTestItem('3', 'Delete User', 'Request', 'DELETE'),
    ];

    const filter: FilterState = { searchText: 'user', methodFilter: null };
    const { filtered, matchedIds } = useFilteredRequests(items, filter);

    const visibleItems = filtered.filter(i => !i.hidden);
    expect(visibleItems.length).toBe(3);
    expect(matchedIds.has('1')).toBe(true);
    expect(matchedIds.has('2')).toBe(true);
    expect(matchedIds.has('3')).toBe(true);
  });

  it('filters by search text (partial match)', () => {
    const items: TestItem[] = [
      createTestItem('1', 'Get Users', 'Request', 'GET'),
      createTestItem('2', 'Create Post', 'Request', 'POST'),
      createTestItem('3', 'Get Posts', 'Request', 'GET'),
    ];

    const filter: FilterState = { searchText: 'post', methodFilter: null };
    const { filtered, matchedIds } = useFilteredRequests(items, filter);

    const visibleItems = filtered.filter(i => !i.hidden);
    expect(visibleItems.length).toBe(2);
    expect(matchedIds.has('1')).toBe(false);
    expect(matchedIds.has('2')).toBe(true);
    expect(matchedIds.has('3')).toBe(true);
  });

  it('filters by method', () => {
    const items: TestItem[] = [
      createTestItem('1', 'Get Users', 'Request', 'GET'),
      createTestItem('2', 'Create User', 'Request', 'POST'),
      createTestItem('3', 'Update User', 'Request', 'PUT'),
      createTestItem('4', 'Get Posts', 'Request', 'GET'),
    ];

    const filter: FilterState = { searchText: '', methodFilter: 'GET' };
    const { filtered, matchedIds } = useFilteredRequests(items, filter);

    const visibleItems = filtered.filter(i => !i.hidden);
    expect(visibleItems.length).toBe(2);
    expect(matchedIds.has('1')).toBe(true);
    expect(matchedIds.has('2')).toBe(false);
    expect(matchedIds.has('3')).toBe(false);
    expect(matchedIds.has('4')).toBe(true);
  });

  it('filters by both search text and method', () => {
    const items: TestItem[] = [
      createTestItem('1', 'Get Users', 'Request', 'GET'),
      createTestItem('2', 'Create User', 'Request', 'POST'),
      createTestItem('3', 'Get Posts', 'Request', 'GET'),
      createTestItem('4', 'Create Post', 'Request', 'POST'),
    ];

    const filter: FilterState = { searchText: 'user', methodFilter: 'GET' };
    const { filtered, matchedIds } = useFilteredRequests(items, filter);

    const visibleItems = filtered.filter(i => !i.hidden);
    expect(visibleItems.length).toBe(1);
    expect(matchedIds.has('1')).toBe(true);
    expect(matchedIds.has('2')).toBe(false);
    expect(matchedIds.has('3')).toBe(false);
    expect(matchedIds.has('4')).toBe(false);
  });

  it('shows ancestors of matched items', () => {
    const items: TestItem[] = [
      createTestItem('g1', 'Group 1', 'RequestGroup'),
      createTestItem('g1-1', 'Subgroup 1-1', 'RequestGroup', undefined, ['g1']),
      createTestItem('r1', 'Request in Subgroup', 'Request', 'GET', ['g1', 'g1-1']),
      createTestItem('g2', 'Group 2', 'RequestGroup'),
      createTestItem('r2', 'Request in Group 2', 'Request', 'POST', ['g2']),
    ];

    const filter: FilterState = { searchText: 'request in subgroup', methodFilter: null };
    const { filtered, matchedIds, ancestorIdsOfMatches } = useFilteredRequests(items, filter);

    expect(matchedIds.has('r1')).toBe(true);
    expect(ancestorIdsOfMatches.has('g1')).toBe(true);
    expect(ancestorIdsOfMatches.has('g1-1')).toBe(true);
    expect(ancestorIdsOfMatches.has('g2')).toBe(false);

    const visibleItems = filtered.filter(i => !i.hidden);
    expect(visibleItems.length).toBe(3);
    expect(visibleItems.some(i => i.doc._id === 'g1')).toBe(true);
    expect(visibleItems.some(i => i.doc._id === 'g1-1')).toBe(true);
    expect(visibleItems.some(i => i.doc._id === 'r1')).toBe(true);
  });

  it('expands collapsed groups when filter is applied', () => {
    const items: TestItem[] = [
      {
        ...createTestItem('g1', 'Group 1', 'RequestGroup'),
        collapsed: true,
      },
      {
        ...createTestItem('r1', 'Request in Group', 'Request', 'GET', ['g1']),
        collapsed: false,
      },
    ];

    const filter: FilterState = { searchText: 'request', methodFilter: null };
    const { filtered } = useFilteredRequests(items, filter);

    const groupItem = filtered.find(i => i.doc._id === 'g1');
    expect(groupItem?.collapsed).toBe(false);
  });

  it('keeps non-matched items hidden', () => {
    const items: TestItem[] = [
      createTestItem('1', 'Match This', 'Request', 'GET'),
      createTestItem('2', 'Do Not Match', 'Request', 'GET'),
      createTestItem('3', 'Also Match', 'Request', 'POST'),
    ];

    const filter: FilterState = { searchText: 'match', methodFilter: null };
    const { filtered } = useFilteredRequests(items, filter);

    const visibleItems = filtered.filter(i => !i.hidden);
    expect(visibleItems.length).toBe(2);
    expect(visibleItems.some(i => i.doc._id === '2')).toBe(false);
  });

  it('method filter is case-insensitive', () => {
    const items: TestItem[] = [
      createTestItem('1', 'Request 1', 'Request', 'get'),
      createTestItem('2', 'Request 2', 'Request', 'GET'),
      createTestItem('3', 'Request 3', 'Request', 'post'),
    ];

    const filter: FilterState = { searchText: '', methodFilter: 'get' };
    const { filtered, matchedIds } = useFilteredRequests(items, filter);

    const visibleItems = filtered.filter(i => !i.hidden);
    expect(visibleItems.length).toBe(2);
    expect(matchedIds.has('1')).toBe(true);
    expect(matchedIds.has('2')).toBe(true);
    expect(matchedIds.has('3')).toBe(false);
  });

  it('request groups always pass method filter', () => {
    const items: TestItem[] = [
      createTestItem('g1', 'Group 1', 'RequestGroup'),
      createTestItem('r1', 'Request in Group', 'Request', 'POST', ['g1']),
    ];

    const filter: FilterState = { searchText: '', methodFilter: 'GET' };
    const { filtered } = useFilteredRequests(items, filter);

    const groupItem = filtered.find(i => i.doc._id === 'g1');
    expect(groupItem?.hidden).toBe(true);
  });
});
