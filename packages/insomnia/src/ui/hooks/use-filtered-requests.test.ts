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

  describe('multi-level nested group auto-expand on search match', () => {
    it('expands all ancestor groups when a deeply nested request matches', () => {
      const items: TestItem[] = [
        {
          ...createTestItem('l1', 'Level 1', 'RequestGroup'),
          collapsed: true,
        },
        {
          ...createTestItem('l2', 'Level 2', 'RequestGroup', undefined, ['l1']),
          collapsed: true,
        },
        {
          ...createTestItem('l3', 'Level 3', 'RequestGroup', undefined, ['l1', 'l2']),
          collapsed: true,
        },
        {
          ...createTestItem('r-deep', 'Deep Nested Request', 'Request', 'GET', ['l1', 'l2', 'l3']),
          collapsed: false,
        },
        {
          ...createTestItem('r-sibling', 'Sibling Request', 'Request', 'POST'),
          collapsed: false,
        },
      ];

      const filter: FilterState = { searchText: 'deep nested', methodFilter: null };
      const { filtered, matchedIds, ancestorIdsOfMatches } = useFilteredRequests(items, filter);

      expect(matchedIds.has('r-deep')).toBe(true);
      expect(ancestorIdsOfMatches.has('l1')).toBe(true);
      expect(ancestorIdsOfMatches.has('l2')).toBe(true);
      expect(ancestorIdsOfMatches.has('l3')).toBe(true);

      const l1Group = filtered.find(i => i.doc._id === 'l1');
      const l2Group = filtered.find(i => i.doc._id === 'l2');
      const l3Group = filtered.find(i => i.doc._id === 'l3');
      expect(l1Group?.collapsed).toBe(false);
      expect(l2Group?.collapsed).toBe(false);
      expect(l3Group?.collapsed).toBe(false);

      const visibleItems = filtered.filter(i => !i.hidden);
      expect(visibleItems.length).toBe(4);
      expect(visibleItems.some(i => i.doc._id === 'l1')).toBe(true);
      expect(visibleItems.some(i => i.doc._id === 'l2')).toBe(true);
      expect(visibleItems.some(i => i.doc._id === 'l3')).toBe(true);
      expect(visibleItems.some(i => i.doc._id === 'r-deep')).toBe(true);
      expect(visibleItems.some(i => i.doc._id === 'r-sibling')).toBe(false);
    });

    it('expands only direct ancestors of matched items', () => {
      const items: TestItem[] = [
        {
          ...createTestItem('g-a', 'Group A', 'RequestGroup'),
          collapsed: true,
        },
        {
          ...createTestItem('g-a1', 'Subgroup A1', 'RequestGroup', undefined, ['g-a']),
          collapsed: true,
        },
        {
          ...createTestItem('g-a2', 'Subgroup A2', 'RequestGroup', undefined, ['g-a']),
          collapsed: true,
        },
        {
          ...createTestItem('r-a1', 'Request in A1', 'Request', 'GET', ['g-a', 'g-a1']),
          collapsed: false,
        },
        {
          ...createTestItem('r-a2', 'Request in A2', 'Request', 'POST', ['g-a', 'g-a2']),
          collapsed: false,
        },
        {
          ...createTestItem('g-b', 'Group B', 'RequestGroup'),
          collapsed: true,
        },
        {
          ...createTestItem('r-b', 'Request in B', 'Request', 'PUT', ['g-b']),
          collapsed: false,
        },
      ];

      const filter: FilterState = { searchText: 'request in a1', methodFilter: null };
      const { filtered, matchedIds, ancestorIdsOfMatches } = useFilteredRequests(items, filter);

      expect(matchedIds.has('r-a1')).toBe(true);
      expect(ancestorIdsOfMatches.has('g-a')).toBe(true);
      expect(ancestorIdsOfMatches.has('g-a1')).toBe(true);
      expect(ancestorIdsOfMatches.has('g-a2')).toBe(false);
      expect(ancestorIdsOfMatches.has('g-b')).toBe(false);

      const visibleItems = filtered.filter(i => !i.hidden);
      expect(visibleItems.length).toBe(3);
      expect(visibleItems.some(i => i.doc._id === 'g-a')).toBe(true);
      expect(visibleItems.some(i => i.doc._id === 'g-a1')).toBe(true);
      expect(visibleItems.some(i => i.doc._id === 'r-a1')).toBe(true);
    });

    it('handles multiple matches in different branches correctly', () => {
      const items: TestItem[] = [
        {
          ...createTestItem('g-api', 'API Group', 'RequestGroup'),
          collapsed: true,
        },
        {
          ...createTestItem('g-users', 'Users Endpoints', 'RequestGroup', undefined, ['g-api']),
          collapsed: true,
        },
        {
          ...createTestItem('g-posts', 'Posts Endpoints', 'RequestGroup', undefined, ['g-api']),
          collapsed: true,
        },
        {
          ...createTestItem('r-get-user', 'Get User API', 'Request', 'GET', ['g-api', 'g-users']),
          collapsed: false,
        },
        {
          ...createTestItem('r-create-user', 'Create User API', 'Request', 'POST', ['g-api', 'g-users']),
          collapsed: false,
        },
        {
          ...createTestItem('r-get-post', 'Get Post API', 'Request', 'GET', ['g-api', 'g-posts']),
          collapsed: false,
        },
        {
          ...createTestItem('g-other', 'Other Group', 'RequestGroup'),
          collapsed: true,
        },
        {
          ...createTestItem('r-other', 'Other Request', 'Request', 'DELETE', ['g-other']),
          collapsed: false,
        },
      ];

      const filter: FilterState = { searchText: 'api', methodFilter: null };
      const { filtered, matchedIds, ancestorIdsOfMatches } = useFilteredRequests(items, filter);

      expect(matchedIds.has('r-get-user')).toBe(true);
      expect(matchedIds.has('r-create-user')).toBe(true);
      expect(matchedIds.has('r-get-post')).toBe(true);
      expect(matchedIds.has('r-other')).toBe(false);

      expect(ancestorIdsOfMatches.has('g-api')).toBe(true);
      expect(ancestorIdsOfMatches.has('g-users')).toBe(true);
      expect(ancestorIdsOfMatches.has('g-posts')).toBe(true);
      expect(ancestorIdsOfMatches.has('g-other')).toBe(false);

      const gApi = filtered.find(i => i.doc._id === 'g-api');
      const gUsers = filtered.find(i => i.doc._id === 'g-users');
      const gPosts = filtered.find(i => i.doc._id === 'g-posts');
      expect(gApi?.collapsed).toBe(false);
      expect(gUsers?.collapsed).toBe(false);
      expect(gPosts?.collapsed).toBe(false);

      const visibleItems = filtered.filter(i => !i.hidden);
      expect(visibleItems.length).toBe(6);
    });
  });

  describe('filter state persistence behavior', () => {
    it('clears match tracking when filter is cleared', () => {
      const items: TestItem[] = [
        createTestItem('g1', 'Group 1', 'RequestGroup'),
        createTestItem('r1', 'Test Request', 'Request', 'GET', ['g1']),
        createTestItem('r2', 'Other Request', 'Request', 'POST'),
      ];

      const filterWithMatch: FilterState = { searchText: 'test', methodFilter: null };
      const resultWithMatch = useFilteredRequests(items, filterWithMatch);

      expect(resultWithMatch.matchedIds.size).toBe(1);
      expect(resultWithMatch.ancestorIdsOfMatches.size).toBe(1);

      const filterCleared: FilterState = { searchText: '', methodFilter: null };
      const resultCleared = useFilteredRequests(items, filterCleared);

      expect(resultCleared.matchedIds.size).toBe(0);
      expect(resultCleared.ancestorIdsOfMatches.size).toBe(0);

      const g1AfterClear = resultCleared.filtered.find(i => i.doc._id === 'g1');
      const r1AfterClear = resultCleared.filtered.find(i => i.doc._id === 'r1');
      const r2AfterClear = resultCleared.filtered.find(i => i.doc._id === 'r2');

      expect(g1AfterClear?.hidden).toBe(false);
      expect(r1AfterClear?.hidden).toBe(false);
      expect(r2AfterClear?.hidden).toBe(false);
    });

    it('method filter only applies to requests, not groups', () => {
      const items: TestItem[] = [
        createTestItem('g1', 'Group 1', 'RequestGroup'),
        createTestItem('r-get', 'Get Request', 'Request', 'GET', ['g1']),
        createTestItem('r-post', 'Post Request', 'Request', 'POST', ['g1']),
        createTestItem('g2', 'Group 2', 'RequestGroup'),
        createTestItem('r-put', 'Put Request', 'Request', 'PUT', ['g2']),
      ];

      const filter: FilterState = { searchText: '', methodFilter: 'GET' };
      const { filtered, matchedIds, ancestorIdsOfMatches } = useFilteredRequests(items, filter);

      expect(matchedIds.has('r-get')).toBe(true);
      expect(matchedIds.has('r-post')).toBe(false);
      expect(matchedIds.has('r-put')).toBe(false);

      expect(ancestorIdsOfMatches.has('g1')).toBe(true);
      expect(ancestorIdsOfMatches.has('g2')).toBe(false);

      const visibleItems = filtered.filter(i => !i.hidden);
      expect(visibleItems.length).toBe(2);
      expect(visibleItems.some(i => i.doc._id === 'g1')).toBe(true);
      expect(visibleItems.some(i => i.doc._id === 'r-get')).toBe(true);
    });

    it('combined search and method filter works correctly', () => {
      const items: TestItem[] = [
        createTestItem('g-users', 'Users Group', 'RequestGroup'),
        createTestItem('r-get-users', 'Get Users', 'Request', 'GET', ['g-users']),
        createTestItem('r-create-user', 'Create User', 'Request', 'POST', ['g-users']),
        createTestItem('g-posts', 'Posts Group', 'RequestGroup'),
        createTestItem('r-get-posts', 'Get Posts', 'Request', 'GET', ['g-posts']),
        createTestItem('r-create-post', 'Create Post', 'Request', 'POST', ['g-posts']),
      ];

      const filter: FilterState = { searchText: 'user', methodFilter: 'GET' };
      const { filtered, matchedIds, ancestorIdsOfMatches } = useFilteredRequests(items, filter);

      expect(matchedIds.has('r-get-users')).toBe(true);
      expect(matchedIds.has('r-create-user')).toBe(false);
      expect(matchedIds.has('r-get-posts')).toBe(false);
      expect(matchedIds.has('r-create-post')).toBe(false);

      expect(ancestorIdsOfMatches.has('g-users')).toBe(true);
      expect(ancestorIdsOfMatches.has('g-posts')).toBe(false);

      const visibleItems = filtered.filter(i => !i.hidden);
      expect(visibleItems.length).toBe(2);
      expect(visibleItems.some(i => i.doc._id === 'g-users')).toBe(true);
      expect(visibleItems.some(i => i.doc._id === 'r-get-users')).toBe(true);
    });
  });
});
