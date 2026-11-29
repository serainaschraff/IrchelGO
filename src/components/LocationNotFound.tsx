type LocationNotFoundProps = {
  locationDenied?: boolean;
  cameraDenied?: boolean;
  locationRetrying?: boolean;
  cameraRetrying?: boolean;
  status?: string | null;
  onRetryLocation?: () => void;
  onRetryCamera?: () => void;
};

export default function LocationNotFound({
  locationDenied = true,
  cameraDenied = false,
  locationRetrying = false,
  cameraRetrying = false,
  status = null,
  onRetryLocation,
  onRetryCamera,
}: LocationNotFoundProps) {
  const message =
    locationDenied && cameraDenied
      ? "Location and camera access unavailable"
      : locationDenied
        ? "Location access is unavailable"
        : "Camera access is unavailable";

  return (
    <section className="location-not-found" aria-label={message}>
      <svg
        className="location-not-found-icon"
        viewBox="0 0 64 64"
        role="img"
        aria-label={`${locationDenied ? "Location" : "Camera"} access unavailable`}
      >
        {locationDenied ? (
          <>
            <path
              d="M32 57S13 38.5 13 24a19 19 0 1 1 38 0C51 38.5 32 57 32 57Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="24" r="6" fill="none" stroke="currentColor" strokeWidth="4" />
            <path d="M9 55 55 9" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
            <path d="M9 55 55 9" stroke="#ef6868" strokeWidth="5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path
              d="M8 20h10l4-6h20l4 6h10v30H8z"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="35" r="9" fill="none" stroke="currentColor" strokeWidth="5" />
            <path d="M9 55 55 9" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
            <path d="M9 55 55 9" stroke="#ef6868" strokeWidth="5" strokeLinecap="round" />
          </>
        )}
      </svg>
      <strong>
        {locationDenied && cameraDenied
          ? "Location and camera access not found!"
          : locationDenied
            ? "Location not found!"
            : "Camera access not found!"}
      </strong>
      <p>
        {locationDenied && cameraDenied
          ? "Allow both permissions to use the full experience."
          : locationDenied
            ? "Allow location access for the full experience."
            : "Allow camera access to start the AR experience."}
      </p>
      {locationDenied && onRetryLocation ? (
        <button
          type="button"
          onClick={onRetryLocation}
          disabled={locationRetrying}
        >
          {locationRetrying
            ? "Requesting location access..."
            : "Request location access again"}
        </button>
      ) : null}
      {cameraDenied && onRetryCamera ? (
        <button
          type="button"
          onClick={onRetryCamera}
          disabled={cameraRetrying}
        >
          {cameraRetrying
            ? "Requesting camera access..."
            : "Request camera access again"}
        </button>
      ) : null}
      {status ? <p role="status">{status}</p> : null}
      <p className="permission-settings-hint">
        If access was blocked permanently, allow it in your browser or device
        settings, then try again.
      </p>
    </section>
  );
}
