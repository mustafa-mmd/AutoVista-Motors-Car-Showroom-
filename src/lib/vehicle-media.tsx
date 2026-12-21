import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchCarImageOverrides } from './firebase.ts';
import type { Car } from '../types/index.ts';

const INTERIOR_PHOTO = '/src/assets/images/car_interior_cockpit_1797665570974.jpg';

interface VehicleMediaContextValue {
  overrides: Record<string, string>;
  loaded: boolean;
  getPrimaryImage: (car: Car) => string;
  getGalleryImages: (car: Car) => string[];
  getImageSourceLabel: (car: Car) => 'Custom URL' | 'Studio photo' | 'Studio silhouette';
  setLocalOverride: (carId: string, url: string) => void;
  removeLocalOverride: (carId: string) => void;
}

const VehicleMediaContext = createContext<VehicleMediaContextValue | null>(null);

export function VehicleMediaProvider({ children }: { children: React.ReactNode }) {
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCarImageOverrides()
      .then((map) => {
        if (active) setOverrides(map);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setLocalOverride = useCallback((carId: string, url: string) => {
    setOverrides((prev) => ({ ...prev, [carId]: url }));
  }, []);

  const removeLocalOverride = useCallback((carId: string) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[carId];
      return next;
    });
  }, []);

  const getPrimaryImage = useCallback(
    (car: Car) => overrides[car.id] || car.images[0] || '',
    [overrides],
  );

  const getGalleryImages = useCallback(
    (car: Car) => {
      const custom = overrides[car.id];
      if (custom) {
        return custom === INTERIOR_PHOTO ? [custom] : [custom, INTERIOR_PHOTO];
      }
      return car.images;
    },
    [overrides],
  );

  const getImageSourceLabel = useCallback(
    (car: Car): 'Custom URL' | 'Studio photo' | 'Studio silhouette' => {
      if (overrides[car.id]) return 'Custom URL';
      if (car.images[0]) return 'Studio photo';
      return 'Studio silhouette';
    },
    [overrides],
  );

  const value = useMemo(
    () => ({
      overrides,
      loaded,
      getPrimaryImage,
      getGalleryImages,
      getImageSourceLabel,
      setLocalOverride,
      removeLocalOverride,
    }),
    [
      overrides,
      loaded,
      getPrimaryImage,
      getGalleryImages,
      getImageSourceLabel,
      setLocalOverride,
      removeLocalOverride,
    ],
  );

  return <VehicleMediaContext.Provider value={value}>{children}</VehicleMediaContext.Provider>;
}

export function useVehicleMedia() {
  const ctx = useContext(VehicleMediaContext);
  if (!ctx) {
    throw new Error('useVehicleMedia must be used within a VehicleMediaProvider');
  }
  return ctx;
}
