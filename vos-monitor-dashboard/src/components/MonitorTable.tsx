import { useState } from 'react';
import type { MonitorInstance, LiveProduction, VosElementInfo } from '../dataService';
import { setSourceState } from '../dataService';

interface MonitorTableProps {
  monitors: MonitorInstance[];
  productions: LiveProduction[];
  vosElement: VosElementInfo | null;
  connection: string;
  onRefresh: () => void;
}

function getStateClass(state: string): string {
  const s = state.toUpperCase();
  if (s === 'RUNNING') return 'state-running';
  if (s === 'OFFLINE') return 'state-offline';
  return 'state-other';
}

function getLinkedProduction(monitor: MonitorInstance, productions: LiveProduction[]): LiveProduction | undefined {
  if (monitor.channelNumber === null) return undefined;
  return productions.find(p => {
    const ch = parseInt(p.playoutChannel, 10);
    return !isNaN(ch) && ch === monitor.channelNumber;
  });
}

function formatTime(isoString: string): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

export function MonitorTable({ monitors, productions, vosElement, connection, onRefresh }: MonitorTableProps) {
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  if (monitors.length === 0) {
    return <div className="no-data">Keine VOS Monitor-Instanzen gefunden.</div>;
  }

  async function handleStateChange(monitor: MonitorInstance, newState: 'RUNNING' | 'OFFLINE') {
    if (!vosElement || !connection) return;
    const confirmed = window.confirm(
      `${monitor.name} (CH ${monitor.channelNumber}) wirklich ${newState === 'RUNNING' ? 'starten' : 'stoppen'}?`
    );
    if (!confirmed) return;

    setActionLoading(monitor.pipeId);
    await setSourceState(connection, vosElement.dmaId, vosElement.elementId, monitor.pipeId, newState);
    setActionLoading(null);
    // Refresh data after a short delay to allow the state change to propagate
    setTimeout(onRefresh, 2000);
  }

  return (
    <div className="monitor-table-wrapper">
      <table className="monitor-table">
        <thead>
          <tr>
            <th className="col-status">Status</th>
            <th className="col-name">Instanz</th>
            <th className="col-channel">CH</th>
            <th className="col-platform">Plattform</th>
            <th className="col-region">Region</th>
            <th className="col-protocol">Protokoll</th>
            <th className="col-streams">Streams</th>
            <th className="col-production">Produktion heute</th>
            <th className="col-actions">Aktionen</th>
          </tr>
        </thead>
        <tbody>
          {monitors.map(monitor => {
            const stateClass = getStateClass(monitor.state);
            const production = getLinkedProduction(monitor, productions);
            const displayName = monitor.name || monitor.displayKey;
            const isLoading = actionLoading === monitor.pipeId;
            const isRunning = monitor.state.toUpperCase() === 'RUNNING';

            return (
              <tr key={monitor.pipeId} className={`monitor-row ${stateClass}`}>
                <td className="col-status">
                  <span className="row-status-dot"></span>
                  <span className={`row-state-badge ${stateClass}`}>
                    {monitor.state.toUpperCase()}
                  </span>
                </td>
                <td className="col-name" title={displayName}>
                  <span className="cell-ellipsis">{displayName}</span>
                </td>
                <td className="col-channel">
                  {monitor.channelNumber !== null ? monitor.channelNumber : '—'}
                </td>
                <td className="col-platform">{monitor.platform || '—'}</td>
                <td className="col-region" title={monitor.region || ''}>
                  <span className="cell-ellipsis">{monitor.region || '—'}</span>
                </td>
                <td className="col-protocol">{monitor.protocol || '—'}</td>
                <td className="col-streams">{monitor.streamCount || '—'}</td>
                <td className="col-production">
                  {production ? (
                    <div className="production-info" title={`${production.title} — ${production.homeTeam} vs ${production.guestTeam}`}>
                      <span className="production-title-cell">{production.title}</span>
                      <span className="production-meta">
                        {formatTime(production.matchStart)}{production.competition ? ` · ${production.competition}` : ''}
                      </span>
                    </div>
                  ) : (
                    <span className="no-production-tag">—</span>
                  )}
                </td>
                <td className="col-actions">
                  {isLoading ? (
                    <span className="action-loading">...</span>
                  ) : isRunning ? (
                    <button
                      className="action-btn action-stop"
                      onClick={(e) => { e.stopPropagation(); handleStateChange(monitor, 'OFFLINE'); }}
                      title="Source stoppen"
                    >
                      <span className="icon">stop</span>
                    </button>
                  ) : (
                    <button
                      className="action-btn action-start"
                      onClick={(e) => { e.stopPropagation(); handleStateChange(monitor, 'RUNNING'); }}
                      title="Source starten"
                    >
                      <span className="icon">play_arrow</span>
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
