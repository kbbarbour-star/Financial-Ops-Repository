import { afterEach, describe, expect, it, vi } from 'vitest';
import { ASSIGNMENT_GROUPS, USERS_RECORDS } from '../data/usersAndGroups';
import { INCIDENTS_RECORDS, INCIDENT_ACTIVITY_RECORDS } from '../data/incidentsAndActivity';
import { KNOWLEDGE_BASE_RECORDS } from '../data/knowledgeBase';
import { SERVICES_RECORDS } from '../data/services';
import { SLA_DEFINITIONS } from '../data/slaDefinitions';
import type { TabId } from '../types/itsm';
import {
  buildTabCsv,
  downloadActiveTabCsv,
  downloadAllTabsZip,
} from './exportCsv';

const REF_NOW_MS = Date.parse('2026-11-24T12:00:00Z');

/**
 * Minimal RFC 4180 CSV parser to verify every generated row parses cleanly
 * to the exact same column count as its header, even with quoted commas/newlines.
 */
function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (inQuotes) {
      if (ch === '"' && csv[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && csv[i + 1] === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

describe('exportCsv', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const expectedTabs: Array<{ tab: TabId; filename: string; recordCount: number }> = [
    { tab: 'Incidents', filename: 'Incidents.csv', recordCount: INCIDENTS_RECORDS.length },
    { tab: 'Users', filename: 'Users.csv', recordCount: USERS_RECORDS.length },
    { tab: 'AssignmentGroups', filename: 'AssignmentGroups.csv', recordCount: ASSIGNMENT_GROUPS.length },
    { tab: 'Services', filename: 'Services.csv', recordCount: SERVICES_RECORDS.length },
    { tab: 'SLA_Definitions', filename: 'SLA_Definitions.csv', recordCount: SLA_DEFINITIONS.length },
    { tab: 'IncidentActivity', filename: 'IncidentActivity.csv', recordCount: INCIDENT_ACTIVITY_RECORDS.length },
    { tab: 'KnowledgeBase', filename: 'KnowledgeBase.csv', recordCount: KNOWLEDGE_BASE_RECORDS.length },
  ];

  it.each(expectedTabs)(
    'builds valid RFC 4180 CSV with CRLF line endings for $tab',
    ({ tab, filename, recordCount }) => {
      const result = buildTabCsv(tab, REF_NOW_MS);

      expect(result.filename).toBe(filename);
      expect(result.content).toContain('\r\n');

      const parsed = parseCsv(result.content);
      expect(parsed).toHaveLength(recordCount + 1);

      const headerLength = parsed[0].length;
      for (const row of parsed) {
        expect(row).toHaveLength(headerLength);
      }
    }
  );

  it('includes computed SLA fields in Incidents CSV', () => {
    const { content } = buildTabCsv('Incidents', REF_NOW_MS);
    const parsed = parseCsv(content);
    const headers = parsed[0];

    const modeIdx = headers.indexOf('SLA Calculation Mode');
    const statusIdx = headers.indexOf('Computed SLA Status');
    const elapsedIdx = headers.indexOf('Elapsed Calendar Minutes');

    expect(modeIdx).toBeGreaterThan(-1);
    expect(statusIdx).toBeGreaterThan(-1);
    expect(elapsedIdx).toBeGreaterThan(-1);

    for (const row of parsed.slice(1)) {
      expect(row[modeIdx]).not.toBe('');
      expect(row[statusIdx]).not.toBe('Unknown');
      expect(Number.isNaN(Number(row[elapsedIdx]))).toBe(false);
    }
  });

  it('downloads the active tab as a text/csv Blob and revokes the object URL', async () => {
    vi.useFakeTimers();

    const clickedDownloads: Array<{ href: string; download: string }> = [];
    const mockLink = {
      href: '',
      download: '',
      click: vi.fn(() => {
        clickedDownloads.push({ href: mockLink.href, download: mockLink.download });
      }),
    };

    const appendChild = vi.fn();
    const removeChild = vi.fn();
    vi.stubGlobal('document', {
      createElement: vi.fn(() => mockLink),
      body: { appendChild, removeChild },
    });
    vi.stubGlobal('window', {
      setTimeout: (fn: TimerHandler, ms?: number) => globalThis.setTimeout(fn, ms),
    });

    const captured: { blob: Blob | null } = { blob: null };
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj) => {
      captured.blob = obj as Blob;
      return 'blob:mock-csv-url';
    });
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const filename = downloadActiveTabCsv('Services', REF_NOW_MS);

    expect(filename).toBe('Services.csv');
    expect(appendChild).toHaveBeenCalledWith(mockLink);
    expect(removeChild).toHaveBeenCalledWith(mockLink);
    expect(clickedDownloads).toEqual([{ href: 'blob:mock-csv-url', download: 'Services.csv' }]);
    expect(captured.blob).not.toBeNull();
    expect(captured.blob?.type).toContain('text/csv');

    const text = await captured.blob!.text();
    expect(text).toContain('Service ID,Service Name');

    expect(revokeSpy).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revokeSpy).toHaveBeenCalledWith('blob:mock-csv-url');
  });

  it('builds and downloads a valid ZIP archive containing all 7 CSV files', async () => {
    const mockLink = { href: '', download: '', click: vi.fn() };
    vi.stubGlobal('document', {
      createElement: vi.fn(() => mockLink),
      body: { appendChild: vi.fn(), removeChild: vi.fn() },
    });
    vi.stubGlobal('window', {
      setTimeout: (fn: TimerHandler, ms?: number) => globalThis.setTimeout(fn, ms),
    });

    const captured: { blob: Blob | null } = { blob: null };
    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj) => {
      captured.blob = obj as Blob;
      return 'blob:mock-zip-url';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const archiveName = downloadAllTabsZip(REF_NOW_MS);

    expect(archiveName).toBe('Meridian_Financial_ITSM_7Tabs.zip');
    expect(mockLink.download).toBe('Meridian_Financial_ITSM_7Tabs.zip');
    expect(captured.blob).not.toBeNull();
    expect(captured.blob?.type).toBe('application/zip');

    const bytes = new Uint8Array(await captured.blob!.arrayBuffer());
    const view = new DataView(bytes.buffer);

    // Local file header signature at byte 0: PK\x03\x04 (little-endian 0x04034b50)
    expect(view.getUint32(0, true)).toBe(0x04034b50);

    // End of central directory record at last 22 bytes: PK\x05\x06 (little-endian 0x06054b50)
    const eocdOffset = bytes.length - 22;
    expect(view.getUint32(eocdOffset, true)).toBe(0x06054b50);
    expect(view.getUint16(eocdOffset + 8, true)).toBe(7);
    expect(view.getUint16(eocdOffset + 10, true)).toBe(7);

    const decoded = new TextDecoder('latin1').decode(bytes);
    for (const { filename } of expectedTabs) {
      expect(decoded).toContain(filename);
    }
  });
});