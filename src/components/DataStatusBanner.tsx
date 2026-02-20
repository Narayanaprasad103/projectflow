import { useData } from '../context/DataContext';
import './DataStatusBanner.css';

export function DataStatusBanner() {
  const { isInitialLoading, isMutating, loadError, reloadAll } = useData();

  if (loadError) {
    return (
      <div className="data-status-banner error">
        <span>{loadError}</span>
        <button type="button" onClick={() => void reloadAll()}>
          Retry
        </button>
      </div>
    );
  }

  if (isInitialLoading) {
    return (
      <div className="data-status-banner loading">
        <span>Loading latest data...</span>
      </div>
    );
  }

  if (isMutating) {
    return (
      <div className="data-status-banner syncing">
        <span>Saving changes...</span>
      </div>
    );
  }

  return null;
}

