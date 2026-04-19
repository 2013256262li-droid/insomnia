import { useMemo } from 'react';

import { models } from '~/insomnia-data';
import type { BaseModel } from '~/models';

import { fuzzyMatchAll } from '../../common/misc';

export type RequestMethodFilter = string | null;

interface SearchableFields {
  name: string;
  description: string;
  url?: string;
  method?: string;
  _id: string;
  type: BaseModel['type'];
}

function isNameMatched(filter: string, doc: SearchableFields): boolean {
  return Boolean(
    fuzzyMatchAll(filter, [doc.name, doc.description, ...(models.requestGroup.isRequestGroup(doc) ? [] : [doc.url!])], {
      splitSpace: false,
      loose: true,
    })?.indexes,
  );
}

function isMethodMatched(methodFilter: RequestMethodFilter, doc: SearchableFields): boolean {
  if (!methodFilter) {
    return true;
  }
  if (models.requestGroup.isRequestGroup(doc)) {
    return true;
  }
  return doc.method?.toUpperCase() === methodFilter.toUpperCase();
}

export interface FilterState {
  searchText: string;
  methodFilter: RequestMethodFilter;
}

export function useFilteredRequests<
  T extends { doc: SearchableFields; ancestors?: string[]; hidden: boolean; collapsed: boolean },
>(
  requests: T[],
  filter: FilterState,
): {
  filtered: T[];
  matchedIds: Set<string>;
  ancestorIdsOfMatches: Set<string>;
} {
  return useMemo(() => {
    const { searchText, methodFilter } = filter;
    const hasFilter = searchText || methodFilter;

    if (!hasFilter) {
      return {
        filtered: requests,
        matchedIds: new Set(),
        ancestorIdsOfMatches: new Set(),
      };
    }

    const matchedIds = new Set<string>();
    const ancestorIdsOfMatches = new Set<string>();

    const collection = requests.map(node => {
      const nameMatch = !searchText || isNameMatched(searchText, node.doc);
      const methodMatch = isMethodMatched(methodFilter, node.doc);
      const isMatch = nameMatch && methodMatch;

      if (isMatch && !models.requestGroup.isRequestGroup(node.doc)) {
        matchedIds.add(node.doc._id);
      }

      return {
        ...node,
        hidden: !isMatch,
        collapsed: hasFilter ? false : node.collapsed,
      };
    });

    collection.forEach(node => {
      const ancestors = node.ancestors || [];

      if (!node.hidden) {
        ancestors.forEach(ancestorId => {
          const ancestor = collection.find(n => n.doc._id === ancestorId);

          if (ancestor) {
            ancestor.hidden = false;
            ancestorIdsOfMatches.add(ancestorId);
          }
        });
      }
    });

    return {
      filtered: collection,
      matchedIds,
      ancestorIdsOfMatches,
    };
  }, [requests, filter.searchText, filter.methodFilter]);
}
