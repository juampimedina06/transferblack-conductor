import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelVehicleChangeRequest,
  createVehicleChangeRequest,
  getMyVehicles,
  retryVehicleDocument,
} from '@/core/vehicle/actions/vehicleChange.actions';
import type {
  CreateVehicleChangeRequestInput,
  DriverVehiclesOverviewDto,
  RetryVehicleDocumentInput,
} from '@/core/vehicle/interface/vehicleChange.interface';

export const DRIVER_VEHICLES_QUERY_KEY = ['driver', 'me', 'vehicles'] as const;

export function useDriverVehicles(enabled: boolean = true) {
  return useQuery<DriverVehiclesOverviewDto>({
    queryKey: DRIVER_VEHICLES_QUERY_KEY,
    queryFn: getMyVehicles,
    enabled,
    staleTime: 60 * 1000,
    retry: 1,
  });
}

export function useCreateVehicleChangeRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateVehicleChangeRequestInput) =>
      createVehicleChangeRequest(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DRIVER_VEHICLES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['driver', 'me'] });
    },
  });
}

export function useRetryVehicleDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: {
      vehicleId: string;
      input: RetryVehicleDocumentInput;
    }) => retryVehicleDocument(params.vehicleId, params.input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DRIVER_VEHICLES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['driver', 'me'] });
    },
  });
}

export function useCancelVehicleChangeRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => cancelVehicleChangeRequest(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DRIVER_VEHICLES_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['driver', 'me'] });
    },
  });
}
