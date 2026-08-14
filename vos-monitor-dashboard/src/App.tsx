import { useEffect, useState } from 'react';
import { bootstrapSession, signOut } from './api';
import { fetchDashboardData, type DashboardData, type MonitorInstance, type LiveProduction } from './dataService';
import { Header } from './components/Header';
import { MonitorCard } from './components/MonitorCard';
import { ThemeProvider, useTheme } from './ThemeContext';

function AppContent() {
  const [connection, setConnection] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const { theme } = useTheme();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Bootstrap session
  useEffect(() => {
    bootstrapSession().then(conn => {
      if (conn) {
        setConnection(conn);
      } else {
        setLoading(false);
        setError('Keine gültige Session. Bitte neu einloggen.');
      }
    });
  }, []);

  // Fetch data
  useEffect(() => {
    if (!connection) return;
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        const result = await fetchDashboardData(connection!);
        if (!cancelled) {
          setData(result);
          setLastRefresh(new Date());
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Fehler beim Laden der Daten');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    const interval = setInterval(load, 60_000); // Refresh every 60s

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [connection]);

  // Match monitors to productions by channel number
  function getLinkedProduction(monitor: MonitorInstance): LiveProduction | undefined {
    if (!data || monitor.channelNumber === null) return undefined;
    return data.productions.find(p => {
      const ch = parseInt(p.playoutChannel, 10);
      return !isNaN(ch) && ch === monitor.channelNumber;
    });
  }

  if (loading && !data) {
    return (
      <div className="app">
        <Header onSignOut={signOut} />
        <main className="main">
          <div className="loading">Lade Daten...</div>
        </main>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="app">
        <Header onSignOut={signOut} />
        <main className="main">
          <div className="error-message">{error}</div>
        </main>
      </div>
    );
  }

  const monitors = data?.monitors ?? [];
  const runningCount = monitors.filter(m => m.state.toUpperCase() === 'RUNNING').length;
  const offlineCount = monitors.filter(m => m.state.toUpperCase() === 'OFFLINE').length;
  const otherCount = monitors.length - runningCount - offlineCount;

  return (
    <div className="app">
      <Header onSignOut={signOut} />
      <main className="main">
        {/* Summary bar */}
        <section className="summary-bar">
          <div className="summary-item">
            <span className="summary-label">Gesamt</span>
            <span className="summary-value">{monitors.length}</span>
          </div>
          <div className="summary-item summary-running">
            <span className="summary-label">Running</span>
            <span className="summary-value">{runningCount}</span>
          </div>
          <div className="summary-item summary-offline">
            <span className="summary-label">Offline</span>
            <span className="summary-value">{offlineCount}</span>
          </div>
          {otherCount > 0 && (
            <div className="summary-item summary-other">
              <span className="summary-label">Andere</span>
              <span className="summary-value">{otherCount}</span>
            </div>
          )}
          {lastRefresh && (
            <div className="summary-item summary-refresh">
              <span className="summary-label">Letztes Update</span>
              <span className="summary-value">{lastRefresh.toLocaleTimeString('de-DE')}</span>
            </div>
          )}
        </section>

        {/* Monitor cards */}
        <section className="monitors-grid">
          {monitors.map(monitor => (
            <MonitorCard
              key={monitor.pipeId}
              monitor={monitor}
              linkedProduction={getLinkedProduction(monitor)}
            />
          ))}
          {monitors.length === 0 && (
            <div className="no-data">Keine VOS Monitor-Instanzen gefunden.</div>
          )}
        </section>
      </main>
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}
