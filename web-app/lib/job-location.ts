export function currentJobLocation(): Promise<{ latitude: number; longitude: number; accuracy: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("GPS is unavailable on this device."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude, accuracy } }) => resolve({ latitude, longitude, accuracy }),
      (error) => reject(new Error(error.code === 1
        ? "Allow location access for UrbanHelpHub in your browser, then try again."
        : "Could not get your GPS location. Turn on location services and try again.")),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
  });
}

export function jobDirections(latitude?: string | number | null, longitude?: string | number | null) {
  if (latitude == null || longitude == null || latitude === "" || longitude === "") return null;

  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;

  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`;
}
