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

export function coordinatesFromMapPin(input: string): { latitude: number; longitude: number } | null {
  function parsePair(value: string) {
    const match = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(value);
    if (!match || !jobDirections(match[1], match[2])) return null;
    return { latitude: Number(match[1]), longitude: Number(match[2]) };
  }

  const direct = parsePair(input);
  if (direct) return direct;

  try {
    const url = new URL(input.trim());
    const mapsHost = /^maps\.google\.(?:com|ca)$/.test(url.hostname);
    const mapsPage = /^(?:www\.)?google\.(?:com|ca)$/.test(url.hostname) && /^\/maps(?:\/|$)/.test(url.pathname);
    if (url.protocol !== "https:" || (!mapsHost && !mapsPage)) return null;

    const decodedPath = decodeURIComponent(url.pathname);
    const pin = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(decodedPath);
    if (pin) return parsePair(`${pin[1]},${pin[2]}`);

    for (const value of [url.searchParams.get("query"), url.searchParams.get("q"), decodedPath.split("/").at(-1)]) {
      if (value) {
        const coordinates = parsePair(value);
        if (coordinates) return coordinates;
      }
    }
    const mapCenter = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,|\/|$)/.exec(decodedPath);
    return mapCenter ? parsePair(`${mapCenter[1]},${mapCenter[2]}`) : null;
  } catch {
    return null;
  }
}
