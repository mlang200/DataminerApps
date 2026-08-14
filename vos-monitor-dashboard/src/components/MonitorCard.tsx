import type { MonitorInstance, LiveProduction } from '../dataService';

interface MonitorCardProps {
  monitor: MonitorInstance;
  linkedProduction?: LiveProduction;
}

function formatDateTime(isoString: string): string {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStateClass(state: string): string {
  const s = state.toUpperCase();
  if (s === 'RUNNING') return 'state-running';
  if (s === 'OFFLINE') return 'state-offline';
  return 'state-other';
}

export function MonitorCard({ monitor, linkedProduction }: MonitorCardProps) {
  const stateClass = getStateClass(monitor.state);

  return (
    <div className={`monitor-card ${stateClass}`}>
      <div className="card-header">
        <div className="card-status-indicator"></div>
        <div className="card-title-group">
          <h3 className="card-name">{monitor.name || monitor.displayKey}</h3>
          {monitor.channelNumber !== null && (
            <span className="card-channel">CH {monitor.channelNumber}</span>
          )}
        </div>
        <span className={`card-state-badge ${stateClass}`}>
          {monitor.state}
        </span>
      </div>

      <div className="card-details">
        {monitor.platform && monitor.platform !== 'N/A' && (
          <div className="detail-row">
            <span className="detail-label">Platform</span>
            <span className="detail-value">{monitor.platform}</span>
          </div>
        )}
        {monitor.region && monitor.region !== 'N/A' && (
          <div className="detail-row">
            <span className="detail-label">Region</span>
            <span className="detail-value">{monitor.region}</span>
          </div>
        )}
        {monitor.protocol && monitor.protocol !== 'N/A' && (
          <div className="detail-row">
            <span className="detail-label">Protokoll</span>
            <span className="detail-value">{monitor.protocol}</span>
          </div>
        )}
        {monitor.streamCount && monitor.streamCount !== 'N/A' && (
          <div className="detail-row">
            <span className="detail-label">Streams</span>
            <span className="detail-value">{monitor.streamCount}</span>
          </div>
        )}
      </div>

      {linkedProduction && (
        <div className="card-production">
          <div className="production-header">
            <span className="icon production-icon">live_tv</span>
            <span className="production-title">{linkedProduction.title}</span>
          </div>
          <div className="production-details">
            {linkedProduction.homeTeam && linkedProduction.homeTeam !== 'N/A' && (
              <div className="detail-row">
                <span className="detail-label">Match</span>
                <span className="detail-value">
                  {linkedProduction.homeTeam} vs {linkedProduction.guestTeam}
                </span>
              </div>
            )}
            {linkedProduction.competition && linkedProduction.competition !== 'N/A' && (
              <div className="detail-row">
                <span className="detail-label">Wettbewerb</span>
                <span className="detail-value">{linkedProduction.competition}</span>
              </div>
            )}
            {linkedProduction.venue && linkedProduction.venue !== 'N/A' && (
              <div className="detail-row">
                <span className="detail-label">Ort</span>
                <span className="detail-value">{linkedProduction.venue}</span>
              </div>
            )}
            <div className="detail-row">
              <span className="detail-label">Start</span>
              <span className="detail-value">{formatDateTime(linkedProduction.productionStart)}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">Ende</span>
              <span className="detail-value">{formatDateTime(linkedProduction.productionEnd)}</span>
            </div>
            {linkedProduction.status && (
              <div className="detail-row">
                <span className="detail-label">Status</span>
                <span className="detail-value">{linkedProduction.status}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {!linkedProduction && (
        <div className="card-no-production">
          <span className="no-production-text">Keine aktive Produktion</span>
        </div>
      )}
    </div>
  );
}
