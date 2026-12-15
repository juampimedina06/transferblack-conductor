import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { VehicleChangeDocumentType } from '@/core/vehicle/interface/vehicleChange.interface';

export interface VehicleChangeDraftDoc {
  filePath: string;
  fileUrl?: string | null;
  localUri?: string | null;
  mimeType?: string | null;
  documentNumber: string;
  issuedAt: string | null;
  expiresAt: string | null;
}

export interface VehicleChangeDraftVehicle {
  brand: string;
  model: string;
  color: string;
  vehicleType: string;
  seatCount: number;
  year: number | null;
  plate: string;
  chassisNumber: string;
  engineNumber: string;
  catalogSlug: string | null;
}

interface VehicleChangeDraftState {
  step: 1 | 2;
  vehicle: VehicleChangeDraftVehicle;
  documents: Partial<Record<VehicleChangeDocumentType, VehicleChangeDraftDoc>>;
  setStep: (step: 1 | 2) => void;
  patchVehicle: (patch: Partial<VehicleChangeDraftVehicle>) => void;
  setDocument: (
    type: VehicleChangeDocumentType,
    doc: VehicleChangeDraftDoc | null
  ) => void;
  resetDraft: () => void;
}

const INITIAL_VEHICLE: VehicleChangeDraftVehicle = {
  brand: '',
  model: '',
  color: 'Negro',
  vehicleType: 'Sedán',
  seatCount: 4,
  year: null,
  plate: '',
  chassisNumber: '',
  engineNumber: '',
  catalogSlug: null,
};

export const useVehicleChangeDraftStore = create<VehicleChangeDraftState>()(
  persist(
    (set) => ({
      step: 1,
      vehicle: { ...INITIAL_VEHICLE },
      documents: {},

      setStep: (step) => set({ step }),

      patchVehicle: (patch) =>
        set((state) => ({
          vehicle: { ...state.vehicle, ...patch },
        })),

      setDocument: (type, doc) =>
        set((state) => {
          const next = { ...state.documents };
          if (doc) {
            next[type] = doc;
          } else {
            delete next[type];
          }
          return { documents: next };
        }),

      resetDraft: () =>
        set({
          step: 1,
          vehicle: { ...INITIAL_VEHICLE },
          documents: {},
        }),
    }),
    {
      name: '@transferblack/vehicle-change-draft',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
