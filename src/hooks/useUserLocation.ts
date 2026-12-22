import { useCallback, useEffect, useState } from 'react';
import type { BusinessItem } from '../types';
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

function getPositionOnce(
  options: PositionOptions,
  hardTimeoutMs: number
): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject({
        code: 3, // TIMEOUT
        message: 'Geolocation timed out',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      } as GeolocationPositionError);
    }, hardTimeoutMs);

    const finishResolve = (pos: GeolocationPosition) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(pos);
    };
    const finishReject = (err: GeolocationPositionError) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(err);
    };

    try {
      navigator.geolocation.getCurrentPosition(
        finishResolve,
        finishReject,
        options
      );
    } catch (syncErr) {
      finishReject({
        code: 2, // POSITION_UNAVAILABLE
        message:
          syncErr instanceof Error ? syncErr.message : 'Geolocation failed',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      } as GeolocationPositionError);
    }
  });
}

function formatGeolocationErrorMessage(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) {
    return 'دسترسی به موقعیت مکانی بسته است. از تنظیمات مرورگر اجازه دسترسی بدهید یا شهر خود را از لیست انتخاب کنید.';
  }
  if (error.code === error.TIMEOUT) {
    return 'دریافت موقعیت مکانی زمان‌بر شد. لوکیشن گوشی (GPS) را روشن کنید و دوباره تلاش کنید یا شهر را از لیست انتخاب کنید.';
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return 'دستگاه شما در حال حاضر موقعیت مکانی را دریافت نکرد. لوکیشن گوشی، اینترنت یا فیلترشکن را بررسی کنید یا شهر را دستی انتخاب کنید.';
  }
  return 'تشخیص موقعیت مکانی انجام نشد. لطفاً شهر خود را از لیست انتخاب کنید.';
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
        selectedNeighborhood: 'ALL',
        hasExplicitChoice: true,
        gpsPromptDismissed: true,
      };
      saveUserLocationState(next);
      return next;
    });
  }, []);

  const selectCityAndNeighborhood = useCallback(
    (city: string, neighborhood: string) => {
      const cleanCity = (city || 'ALL').trim() || 'ALL';
      const cleanNeighborhood = (neighborhood || 'ALL').trim() || 'ALL';
      setState((prev) => {
        const next: SavedUserLocationState = {
          ...prev,
          selectedCity: cleanCity,
          selectedNeighborhood: cleanNeighborhood,
          hasExplicitChoice: true,
          gpsPromptDismissed: true,
        };
        saveUserLocationState(next);
        return next;
      });
    },
    []
  );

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
    async (options?: {
      autoSelectCity?: boolean;
      businesses?: Array<Pick<BusinessItem, 'city' | 'mapLat' | 'mapLng'>>;
    }): Promise<GpsDetectionResult> => {
      const autoSelectCity = options?.autoSelectCity !== false;
      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        setGpsStatus('unsupported');
        return {
          status: 'unsupported',
          message:
            'تشخیص خودکار موقعیت فقط روی اتصال امن (HTTPS) فعال است. لطفاً شهر خود را از لیست انتخاب کنید.',
        };
      }
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGpsStatus('unsupported');
        return {
          status: 'unsupported',
          message:
            'مرورگر شما از موقعیت‌یابی خودکار پشتیبانی نمی‌کند. می‌توانید شهر را از لیست انتخاب کنید.',
        };
      }

      setGpsStatus('loading');

      let position: GeolocationPosition;
      try {
        // تلاش اول: سریع با موقعیت تقریبی/شبکه و کش کوتاه
        position = await getPositionOnce(
          {
            enableHighAccuracy: false,
            timeout: 7000,
            maximumAge: 3 * 60 * 1000,
          },
          8500
        );
      } catch (firstErr) {
        const geoErr = firstErr as GeolocationPositionError;
        if (geoErr && geoErr.code === geoErr.PERMISSION_DENIED) {
          setGpsStatus('denied');
          setState((prev) => {
            const next: SavedUserLocationState = {
              ...prev,
              gpsPromptDismissed: true,
            };
            saveUserLocationState(next);
            return next;
          });
          return {
            status: 'denied',
            message: formatGeolocationErrorMessage(geoErr),
          };
        }

        // تلاش دوم: دقیق‌تر با GPS دستگاه در صورت timeout یا خطای موقعیت اولیه
        try {
          position = await getPositionOnce(
            {
              enableHighAccuracy: true,
              timeout: 9000,
              maximumAge: 0,
            },
            10500
          );
        } catch (secondErr) {
          const finalErr = secondErr as GeolocationPositionError;
          const denied = finalErr && finalErr.code === finalErr.PERMISSION_DENIED;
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
          return {
            status: denied ? 'denied' : 'error',
            message: formatGeolocationErrorMessage(finalErr),
          };
        }
      }

      const coords: UserCoords = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      };
      const nearest = resolveNearestIranCity(coords, options?.businesses);

      if (!nearest) {
        setGpsStatus('idle');
        return {
          status: 'outside_iran',
          message:
            'موقعیت شما خارج از ایران تشخیص داده شد (احتمالاً به‌دلیل فیلترشکن یا موقعیت تقریبی اینترنت). لطفاً فیلترشکن را خاموش کنید یا شهر را از لیست انتخاب کنید.',
        };
      }

      setGpsStatus('granted');
      setState((prev) => {
        const next: SavedUserLocationState = {
          ...prev,
          coords,
          selectedCity: autoSelectCity ? nearest.city : prev.selectedCity,
          selectedNeighborhood: autoSelectCity
            ? 'ALL'
            : prev.selectedNeighborhood || 'ALL',
          hasExplicitChoice: autoSelectCity ? true : prev.hasExplicitChoice,
          gpsPromptDismissed: true,
        };
        saveUserLocationState(next);
        return next;
      });

      return {
        status: 'granted',
        city: nearest.city,
        province: nearest.province,
        coords,
      };
    },
    []
  );

  return {
    selectedCity: state.selectedCity,
    selectedNeighborhood: state.selectedNeighborhood || 'ALL',
    hasExplicitChoice: state.hasExplicitChoice,
    gpsPromptDismissed: state.gpsPromptDismissed,
    userCoords: state.coords ?? null,
    gpsStatus,
    selectCity,
    selectCityAndNeighborhood,
    dismissGpsPrompt,
    requestGpsLocation,
  };
}
