import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDriverPreferences,
  updateDriverPreferences,
} from '@/core/driver/actions/driverPreferences.actions';
import type {
  DriverPreferencesData,
  PassengerGenderPreference,
} from '@/core/driver/interface/driverPreferences.interface';

export const driverPreferencesQueryKey = ['driver', 'me', 'preferences'] as const;

export const useDriverPreferences = (enabled: boolean = true) => {
  return useQuery({
    queryKey: driverPreferencesQueryKey,
    queryFn: getDriverPreferences,
    enabled,
    staleTime: 60_000,
  });
};

export const useUpdateDriverPreferences = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (preference: PassengerGenderPreference) => updateDriverPreferences(preference),
    onMutate: async (nextPreference) => {
      await queryClient.cancelQueries({ queryKey: driverPreferencesQueryKey });
      const previous = queryClient.getQueryData<DriverPreferencesData>(driverPreferencesQueryKey);
      queryClient.setQueryData<DriverPreferencesData>(driverPreferencesQueryKey, {
        passenger_gender_preference: nextPreference,
      });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(driverPreferencesQueryKey, context.previous);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData<DriverPreferencesData>(driverPreferencesQueryKey, data);
    },
  });
};
