import { queryOptions } from '@tanstack/react-query';
import { getFinanceOverview } from './finance.functions';

export const financeOverviewOptions = queryOptions({
  queryKey: ['finance', 'overview'],
  queryFn: () => getFinanceOverview(),
  staleTime: 10_000,
});