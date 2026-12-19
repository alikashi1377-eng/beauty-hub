import { useCallback, useEffect, useState } from 'react';
import {
  readSavedUserLocation,
  resolveNearestIranCity,
  SavedUserLocationState,
  saveUserLocationState,
  USER_LOCATION_CHANGE_EVENT,
  USER_LOCATION_STORAGE_KEY,
  UserCoords,
  UserGpsPermissionState,
} from '../utils/locationGeoLogic';

export interface GpsDetectionResult {
  status: 'granted' | 'denied' | 'unsupported' | 'outside_iran' | 'error';
  city?: string;
  province?: string;
  coords?: UserCoords;
  message?: string;
}

export function useUserLocation() {
  const [state, setState] = useState<SavedUserLocationState>(() =>
    readSavedUserLocation()
  );
  const [gpsStatus, setGpsStatus] = useState<UserGpsPermissionState>(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return 'unsupported';
    }
    const saved = readSavedUserLocation();
    return saved.coords ? 'granted' : 'idle';
  });

  useEffect(() => {
    const sync = () => {
      setState(readSavedUserLocation());
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === USER_LOCATION_STORAGE_KEY) sync();
    };
    window.addEventListener(USER_LOCATION_CHANGE_EVENT, sync);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(USER_LOCATION_CHANGE_EVENT, sync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const selectCity = useCallback((city: string) => {
    const clean = (city || 'ALL').trim() || 'ALL';
    setState((prev) => {
      const next: SavedUserLocationState = {
        ...prev,
        selectedCity: clean,
        hasExplicitChoice: true,
        gpsPromptDismissed: true,
      };
      saveUserLocationState(next);
      return next;
    });
  }, []);

  const dismissGpsPrompt = useCallback(() => {
    setState((prev) => {
      const next: SavedUserLocationState = {
        ...prev,
        gpsPromptDismissed: true,
      };
      saveUserLocationState(next);
      return next;
    });
  }, []);

  const requestGpsLocation = useCallback(
    (options?: { autoSelectCity?: boolean }): Promise<GpsDetectionResult> => {
      const autoSelectCity = options?.autoSelectCity !== false;
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGpsStatus('unsupported');
        return Promise.resolve({
          status: 'unsupported',
          message:
            'مرورگر شما از موقعیت‌یابی خودکار پشتیبانی نمی‌کند. می‌توانید شهر را دستی انتخاب کنید.',
        });
      }

      setGpsStatus('loading');
      return new Promise<GpsDetectionResult>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const coords: UserCoords = {
              lat: position.coords.latitude,
              lng: position.coords.longitude,
            };
            const nearest = resolveNearestIranCity(coords);
            setGpsStatus('granted');

            if (!nearest) {
              setState((prev) => {
                const next: SavedUserLocationState = {
                  ...prev,
                  coords: null,
                  gpsPromptDismissed: true,
                };
                saveUserLocationState(next);
                return next;
              });
              resolve({
                status: 'outside_iran',
                message:
                  'موقعیت شما خارج از محدوده ایران تشخیص داده شد. لطفاً شهر مورد نظر را دستی انتخاب کنید.',
              });
              return;
            }

            setState((prev) => {
              const next: SavedUserLocationState = {
                ...prev,
                coords,
                selectedCity: autoSelectCity ? nearest.city : prev.selectedCity,
                hasExplicitChoice: autoSelectCity
                  ? true
                  : prev.hasExplicitChoice,
                gpsPromptDismissed: true,
              };
              saveUserLocationState(next);
              return next;
            });

            resolve({
              status: 'granted',
              city: nearest.city,
              province: nearest.province,
              coords,
            });
          },
          (error) => {
            const denied = error.code === error.PERMISSION_DENIED;
            setGpsStatus(denied ? 'denied' : 'idle');
            if (denied) {
              setState((prev) => {
                const next: SavedUserLocationState = {
                  ...prev,
                  gpsPromptDismissed: true,
                };
                saveUserLocationState(next);
                return next;
              });
            }
            resolve({
              status: denied ? 'denied' : 'error',
              message: denied
                ? 'دسترسی موقعیت مکانی داده نشد. می‌توانید شهر خود را از لیست انتخاب کنید.'
                : 'تشخیص موقعیت مکانی انجام نشد. لطفاً شهر خود را دستی انتخاب کنید.',
            });
          },
          {
            enableHighAccuracy: false,
            timeout: 8000,
            maximumAge: 5 * 60 * 1000,
          }
        );
      });
    },
    []
  );

  return {
    selectedCity: state.selectedCity,
    hasExplicitChoice: state.hasExplicitChoice,
    gpsPromptDismissed: state.gpsPromptDismissed,
    userCoords: state.coords ?? null,
    gpsStatus,
    selectCity,
    dismissGpsPrompt,
    requestGpsLocation,
  };
}
