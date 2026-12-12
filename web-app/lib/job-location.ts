type JobPosition = { latitude: number; longitude: number; accuracy: number };

export function currentJobLocation(signal?: AbortSignal): Promise<JobPosition> {
  return new Promise((resolve, reject) => {
    const geolocation = navigator.geolocation;
    if (!geolocation || !window.isSecureContext) {
      reject(new Error("This browser cannot share a location on this page."));
      return;
    }
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }

    let watchId: number | undefined;
    let sawApproximateLocation = false;
    let gpsUnavailable = false;

    function stop() {
      window.clearTimeout(deadline);
      if (watchId !== undefined) geolocation.clearWatch(watchId);
      signal?.removeEventListener("abort", cancel);
    }

    function cancel() {
      stop();
      reject(signal?.reason);
    }

    const deadline = window.setTimeout(() => {
      stop();
      const message = sawApproximateLocation
        ? "Your browser only supplied an approximate location. Enable precise location for your browser and try again."
        : gpsUnavailable
          ? "Your phone could not get a GPS fix. Move near a window or outdoors, then try again."
          : "GPS took too long to respond. Move near a window or outdoors, then try again.";
      reject(new Error(message));
    }, 30_000);
    signal?.addEventListener("abort", cancel, { once: true });

    watchId = geolocation.watchPosition(
      ({ coords: { latitude, longitude, accuracy } }) => {
        if (accuracy > 100) {
          sawApproximateLocation = true;
          return;
        }
        stop();
        resolve({ latitude, longitude, accuracy });
      },
      (error) => {
        if (error.code === 1) {
          stop();
          reject(new Error("Chrome or your browser blocked location access. Allow location for urbanhelphub.com in your browser’s site permissions, then try again."));
        } else if (error.code === 2) {
          gpsUnavailable = true;
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 },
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
