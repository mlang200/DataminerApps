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

export interface DashboardData {
  monitors: MonitorInstance[];
  productions: LiveProduction[];
}

// --- Column indices for Cloud Sources table (PID 15600) ---
// Based on the VOS protocol definition
const CLOUD_SOURCES_COLS = {
  pipeId: 0,     // 15601
  name: 1,       // 15602 (custom naming column via 15699 displayKey)
  state: 2,      // 15603
  protocol: 4,   // 15605
  platform: 5,   // 15606
  region: 6,     // 15607
  streamCount: 10, // 15611
  labels: 11,    // 15612
  displayKey: 20, // 15699
};

// --- Column indices for Live Productions table (PID 3000) ---
const LIVE_PROD_COLS = {
  uuid: 0,       // 3001
  title: 1,      // 3002
  productionStart: 2, // 3003
  matchStart: 3, // 3004
  productionEnd: 4, // 3005
  status: 5,     // 3006
  playoutChannel: 6, // 3007
  venue: 7,      // 3008
  sport: 8,      // 3009
  competition: 9, // 3010
  homeTeam: 10,  // 3011
  guestTeam: 11, // 3012
  provider: 12,  // 3013
  source: 17,    // 3018
};

// --- Helper to parse OA date to ISO string ---
function oaDateToString(value: string | number): string {
  if (!value || value === '-1' || value === 'N/A') return '';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num) || num <= 0) return '';
  // OA Date epoch: 1899-12-30
  const msPerDay = 86400000;
  const oaEpoch = new Date(1899, 11, 30).getTime();
  const date = new Date(oaEpoch + num * msPerDay);
  return date.toISOString();
}

// --- Extract channel number from monitor display key ---
function extractChannelNumber(displayKey: string): number | null {
  // Format: "...mon-ch-hd-XX..." 
  const match = displayKey.match(/mon-ch-hd-(\d+)/i);
  if (match) return parseInt(match[1], 10);
  return null;
}

// --- Fetch element table data ---

interface GetElementsResponse {
  DmaId: number;
  ElementId: number;
  Name: string;
  Protocol: string;
}

interface TableRow {
  Cells: { Value: string; DisplayValue: string }[];
}

interface GetTableResponse {
  Rows: TableRow[];
}

async function findElementByProtocol(connection: string, protocolName: string): Promise<{ dmaId: number; elementId: number } | null> {
  const result = await jsonPost<GetElementsResponse[]>('GetElements', { connection });
  if (!result) return null;

  const el = result.find(e => e.Protocol === protocolName);
  if (!el) return null;
  return { dmaId: el.DmaId, elementId: el.ElementId };
}

async function getTableRows(connection: string, dmaId: number, elementId: number, tablePid: number): Promise<TableRow[]> {
  const result = await jsonPost<GetTableResponse>('GetTableForElement', {
    connection,
    dmaID: dmaId,
    elementID: elementId,
    tableID: tablePid,
    includeCells: true,
    filters: null,
  });
  if (!result || !result.Rows) return [];
  return result.Rows;
}

function cellValue(row: TableRow, idx: number): string {
  const cell = row.Cells?.[idx];
  if (!cell) return '';
  return cell.DisplayValue || cell.Value || '';
}

// --- Main data fetcher ---

export async function fetchDashboardData(connection: string): Promise<DashboardData> {
  // Find VOS element
  const vosElement = await findElementByProtocol(connection, 'Harmonic VOS');

  // Find Live Production Manager element
  const lpmElement = await findElementByProtocol(connection, 'DYN Live Production Manager');

  // Fetch Cloud Sources table (monitors)
  let monitors: MonitorInstance[] = [];
  if (vosElement) {
    const rows = await getTableRows(connection, vosElement.dmaId, vosElement.elementId, 15600);
    monitors = rows
      .map(row => {
        const displayKey = cellValue(row, CLOUD_SOURCES_COLS.displayKey);
        return {
          pipeId: cellValue(row, CLOUD_SOURCES_COLS.pipeId),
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
      .filter(m => m.displayKey.toLowerCase().includes('mon-'));
  }

  // Fetch Live Productions table
  let productions: LiveProduction[] = [];
  if (lpmElement) {
    const rows = await getTableRows(connection, lpmElement.dmaId, lpmElement.elementId, 3000);
    productions = rows.map(row => ({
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
    }));
  }

  return { monitors, productions };
}
