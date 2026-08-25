import { useEffect, useState, useCallback } from 'react';
import { bootstrapSession, signOut, getAuthUrl } from './api';
import { fetchDashboardData, type DashboardData } from './dataService';
import { Header } from './components/Header';
import { MonitorTable } from './components/MonitorTable';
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
        setError('NO_SESSION');
      }
    });
  }, []);

  // Fetch data
  const loadData = useCallback(async () => {
    if (!connection) return;
    try {
      setLoading(true);
      const result = await fetchDashboardData(connection);
      setData(result);
      setLastRefresh(new Date());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Fehler beim Laden der Daten');
    } finally {
      setLoading(false);
    }
  }, [connection]);

  useEffect(() => {
    if (!connection) return;
    loadData();
    const interval = setInterval(loadData, 60_000);
    return () => clearInterval(interval);
  }, [connection, loadData]);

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
          {error === 'NO_SESSION' ? (
            <div className="error-message">
              <p>Keine gültige Session gefunden.</p>
              <p><a href={getAuthUrl()} style={{ color: '#4a9eff', textDecoration: 'underline' }}>Hier klicken zum Einloggen</a></p>
            </div>
          ) : (
            <div className="error-message">{error}</div>
          )}
        </main>
      </div>
    );
  }

  const monitors = data?.monitors ?? [];
  const productions = data?.productions ?? [];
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

        {/* Monitor table */}
        <section className="monitors-section">
          <MonitorTable
            monitors={monitors}
            productions={productions}
            vosElement={data?.vosElement ?? null}
            connection={connection!}
            onRefresh={loadData}
          />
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
