import { queryOptions } from '@tanstack/react-query';
import { getPayOverview } from './pay.functions';
export const payOverviewOptions = queryOptions({ queryKey: ['pay'], queryFn: () => getPayOverview(), staleTime: 30_000 });
