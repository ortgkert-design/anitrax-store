import { queryOptions } from '@tanstack/react-query';
import { getMaintenance } from './maintenance.functions';

export const maintenanceOptions = queryOptions({
  queryKey: ['maintenance'],
  queryFn: () => getMaintenance(),
  staleTime: 30_000,
  refetchInterval: 30_000,
  refetchIntervalInBackground: true,
});
