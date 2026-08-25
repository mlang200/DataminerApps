import { jsonPost } from './api';

// --- Types ---

export interface MonitorInstance {
  pipeId: string;
  name: string;
  displayKey: string;
  state: string;
  protocol: string;
  platform: string;
  region: string;
  streamCount: string;
  labels: string;
  channelNumber: number | null;
}

export interface LiveProduction {
  uuid: string;
  title: string;
  productionStart: string;
  matchStart: string;
  productionEnd: string;
  status: string;
  playoutChannel: string;
  venue: string;
  sport: string;
  competition: string;
  homeTeam: string;
  guestTeam: string;
  provider: string;
  source: string;
}

export interface VosElementInfo {
  dmaId: number;
  elementId: number;
  name: string;
}

export interface DashboardData {
  monitors: MonitorInstance[];
  productions: LiveProduction[];
  vosElement: VosElementInfo | null;
}

// --- Column indices for Cloud Sources table (PID 15600) ---
// Based on the actual API tab=columns order:
// 15601|0-15699|20-15602|1-15603|2-15604|3-15607|6-15606|5-15605|4-15608|7-15612|11-15611|10-...
const CLOUD_SOURCES_COLS = {
  displayKey: 0,   // PID 15699
  name: 1,         // PID 15602
  state: 2,        // PID 15603
  version: 3,      // PID 15604
  region: 4,       // PID 15607
  platform: 5,     // PID 15606
  protocol: 6,     // PID 15605
  ingressUrl: 7,   // PID 15608
  labels: 8,       // PID 15612
  streamCount: 9,  // PID 15611
};

// --- Column indices for Live Productions table (PID 3000) ---
// Based on tab=columns order:
// 3001|0-3002|1-3003|2-3006|5-3005|4-3004|3-3015|14-3014|13-3013|12-3012|11-3011|10-3010|9-3007|6-3008|7-3009|8-3016|15-3017|16-3018|17-3019|18-3020|19
const LIVE_PROD_COLS = {
  uuid: 0,              // 3001
  title: 1,             // 3002
  productionStart: 2,   // 3003
  status: 3,            // 3006
  productionEnd: 4,     // 3005
  matchStart: 5,        // 3004
  signalName: 6,        // 3015
  transmissionType: 7,  // 3014
  provider: 8,          // 3013
  guestTeam: 9,         // 3012
  homeTeam: 10,         // 3011
  competition: 11,      // 3010
  playoutChannel: 12,   // 3007
  venue: 13,            // 3008
  sport: 14,            // 3009
  scriptStartTime: 15,  // 3016
  productionId: 16,     // 3017
  source: 17,           // 3018
  processing: 18,       // 3019
  taker: 19,            // 3020
};

// --- Helper to parse OA date to ISO string ---
function oaDateToString(value: string | number): string {
  if (!value || value === '-1' || value === 'N/A') return '';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num) || num <= 0) return '';
  const msPerDay = 86400000;
  const oaEpoch = new Date(1899, 11, 30).getTime();
  const date = new Date(oaEpoch + num * msPerDay);
  return date.toISOString();
}

// --- Extract channel number from monitor display key ---
function extractChannelNumber(displayKey: string): number | null {
  const match = displayKey.match(/mon-ch-hd-(\d+)/i);
  if (match) return parseInt(match[1], 10);
  return null;
}

// --- Fetch element table data ---

interface TableRow {
  Cells: { Value: string; DisplayValue: string }[];
  IndexValue?: string;
  DisplayIndexValue?: string;
}

async function findAllElementsByProtocol(connection: string, protocolName: string): Promise<VosElementInfo[]> {
  const JSON_API_URL = `${window.location.protocol}//${window.location.host}/API/v1/Json.asmx`;
  try {
    const r = await fetch(`${JSON_API_URL}/GetElementsForView`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ connection, viewID: -1, includeSubViews: true, includeServices: false }),
    });
    const rawJson = await r.json();
    const elements = rawJson.d;
    if (Array.isArray(elements) && elements.length > 0) {
      const matched = elements
        .filter((e: any) => (e.Protocol || e.ProtocolName) === protocolName)
        .map((e: any) => ({
          dmaId: e.DmaId || e.DataMinerID,
          elementId: e.ElementId || e.ID || e.ElementID,
          name: e.Name || e.name,
        }));
      console.log(`[Data] findAllElements "${protocolName}":`, matched.map(m => `${m.name} (${m.dmaId}/${m.elementId})`));
      return matched;
    }
  } catch (e) {
    console.error('[Data] findAllElementsByProtocol failed:', e);
  }
  return [];
}

async function getTableRows(connection: string, dmaId: number, elementId: number, tablePid: number): Promise<TableRow[]> {
  const result = await jsonPost<TableRow[]>('GetTableForParameter', {
    connection,
    dmaID: dmaId,
    elementID: elementId,
    parameterID: tablePid,
    includeCells: true,
  });
  if (!result || !Array.isArray(result)) return [];
  return result;
}

function cellValue(row: TableRow, idx: number): string {
  const cell = row.Cells?.[idx];
  if (!cell) return '';
  return cell.DisplayValue || cell.Value || '';
}

// --- Set VOS Source State ---
export async function setSourceState(
  connection: string,
  dmaId: number,
  elementId: number,
  pipeId: string,
  newState: 'RUNNING' | 'OFFLINE'
): Promise<boolean> {
  try {
    await jsonPost('SetParameter', {
      connection,
      dmaID: dmaId,
      elementID: elementId,
      parameterID: 15653, // Write parameter for Cloud Sources State
      tableIndex: pipeId,
      parameterValue: newState,
    });
    return true;
  } catch (e) {
    console.error('[Action] SetParameter failed:', e);
    return false;
  }
}

// --- Main data fetcher ---

export async function fetchDashboardData(connection: string): Promise<DashboardData> {
  // Find ALL VOS elements
  const vosElements = await findAllElementsByProtocol(connection, 'Harmonic VOS');

  // Find Live Production Manager element
  const lpmElements = await findAllElementsByProtocol(connection, 'DYN Live Production Manager');
  const lpmElement = lpmElements.length > 0 ? lpmElements[0] : null;

  // Fetch Cloud Sources table only from VOS Prod East (Main)
  let monitors: MonitorInstance[] = [];
  const mainElement = vosElements.find(e => e.name.includes('Prod East') || e.name.includes('Main'));
  const targetElements = mainElement ? [mainElement] : vosElements;

  for (const vosElement of targetElements) {
    const rows = await getTableRows(connection, vosElement.dmaId, vosElement.elementId, 15600);
    console.log(`[Data] ${vosElement.name} (${vosElement.dmaId}/${vosElement.elementId}): ${rows.length} rows`);
    const elementMonitors = rows
      .map(row => {
        const displayKey = (row as any).DisplayIndexValue || cellValue(row, CLOUD_SOURCES_COLS.displayKey);
        return {
          pipeId: (row as any).IndexValue || '',
          name: cellValue(row, CLOUD_SOURCES_COLS.name),
          displayKey,
          state: cellValue(row, CLOUD_SOURCES_COLS.state),
          protocol: cellValue(row, CLOUD_SOURCES_COLS.protocol),
          platform: cellValue(row, CLOUD_SOURCES_COLS.platform),
          region: cellValue(row, CLOUD_SOURCES_COLS.region),
          streamCount: cellValue(row, CLOUD_SOURCES_COLS.streamCount),
          labels: cellValue(row, CLOUD_SOURCES_COLS.labels),
          channelNumber: extractChannelNumber(displayKey),
        };
      })
      .filter(m => {
        const dk = m.displayKey.toLowerCase();
        return dk.includes('mon-') && dk.includes('-prd-');
      });
    monitors = monitors.concat(elementMonitors);
    console.log(`[Data] After filter: ${elementMonitors.length} monitors from ${vosElement.name}`);
  }

  // Fetch Live Productions table — filter to today's productions
  let productions: LiveProduction[] = [];
  if (lpmElement) {
    const rows = await getTableRows(connection, lpmElement.dmaId, lpmElement.elementId, 3000);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    productions = rows
      .map(row => ({
        uuid: cellValue(row, LIVE_PROD_COLS.uuid),
        title: cellValue(row, LIVE_PROD_COLS.title),
        productionStart: oaDateToString(cellValue(row, LIVE_PROD_COLS.productionStart)),
        matchStart: oaDateToString(cellValue(row, LIVE_PROD_COLS.matchStart)),
        productionEnd: oaDateToString(cellValue(row, LIVE_PROD_COLS.productionEnd)),
        status: cellValue(row, LIVE_PROD_COLS.status),
        playoutChannel: cellValue(row, LIVE_PROD_COLS.playoutChannel),
        venue: cellValue(row, LIVE_PROD_COLS.venue),
        sport: cellValue(row, LIVE_PROD_COLS.sport),
        competition: cellValue(row, LIVE_PROD_COLS.competition),
        homeTeam: cellValue(row, LIVE_PROD_COLS.homeTeam),
        guestTeam: cellValue(row, LIVE_PROD_COLS.guestTeam),
        provider: cellValue(row, LIVE_PROD_COLS.provider),
        source: cellValue(row, LIVE_PROD_COLS.source),
      }))
      .filter(p => {
        // Keep productions that overlap with today
        if (!p.productionStart) return false;
        const start = new Date(p.productionStart);
        const end = p.productionEnd ? new Date(p.productionEnd) : tomorrow;
        return start < tomorrow && end >= today;
      });
  }

  return {
    monitors,
    productions,
    vosElement: mainElement || (targetElements.length > 0 ? targetElements[0] : null),
  };
}
