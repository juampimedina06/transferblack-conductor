export type PassengerGenderCode = 'MASCULINO' | 'FEMENINO' | 'OTRO';

export type PassengerGenderPreference = PassengerGenderCode | null;

export interface DriverPreferencesData {
  passenger_gender_preference: PassengerGenderPreference;
}

export interface DriverPreferencesResponse {
  data: DriverPreferencesData;
}

export interface UpdateDriverPreferencesPayload {
  passenger_gender_preference: PassengerGenderPreference;
}
