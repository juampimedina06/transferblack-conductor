import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const REPORT_WINDOW_MS = 48 * 60 * 60 * 1000;
const MAX_RECENT_TRIPS = 20;

export interface ReportableTripPoint {
  address: string;
  latitude: number;
  longitude: number;
}

export interface RecentReportableTrip {
  id: string;
  publicCode: string;
  pickup: ReportableTripPoint | null;
  dropoff: ReportableTripPoint | null;
  closedAt: string;
  reported: boolean;
}

interface RecentReportableTripsState {
  trips: RecentReportableTrip[];
  recordTrip: (trip: Omit<RecentReportableTrip, 'reported'>) => void;
  markTripReported: (tripId: string) => void;
  getEligibleTrips: () => RecentReportableTrip[];
}

function pruneExpiredTrips(trips: RecentReportableTrip[]): RecentReportableTrip[] {
  const cutoff = Date.now() - REPORT_WINDOW_MS;
  return trips
    .filter((t) => {
      const ts = new Date(t.closedAt).getTime();
      return Number.isFinite(ts) && ts >= cutoff;
    })
    .slice(0, MAX_RECENT_TRIPS);
}

export const useRecentReportableTripsStore = create<RecentReportableTripsState>()(
  persist(
    (set, get) => ({
      trips: [],

      recordTrip: (trip) =>
        set((state) => {
          const pruned = pruneExpiredTrips(state.trips);
          const existing = pruned.find((t) => t.id === trip.id);
          const filtered = pruned.filter((t) => t.id !== trip.id);
          return {
            trips: [
              {
                ...trip,
                reported: existing?.reported ?? false,
              },
              ...filtered,
            ].slice(0, MAX_RECENT_TRIPS),
          };
        }),

      markTripReported: (tripId) =>
        set((state) => ({
          trips: pruneExpiredTrips(state.trips).map((t) =>
            t.id === tripId ? { ...t, reported: true } : t
          ),
        })),

      getEligibleTrips: () => pruneExpiredTrips(get().trips),
    }),
    {
      name: '@transferblack/recent-reportable-trips',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
