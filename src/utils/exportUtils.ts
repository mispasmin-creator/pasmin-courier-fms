import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getTodayISO } from './delay';

export interface ExportColumn<T> {
  header: string;
  accessor: (row: T) => string | number | null | undefined;
}

/**
 * Exports any table dataset to an Excel (.xlsx) workbook with auto-sized columns.
 */
export function exportToExcel<T>(
  rows: T[],
  columns: ExportColumn<T>[],
  fileNamePrefix: string,
  sheetName = 'Report'
): void {
  const headerRow = columns.map((c) => c.header);
  const bodyRows = rows.map((row) =>
    columns.map((c) => {
      const val = c.accessor(row);
      return val === null || val === undefined ? '' : val;
    })
  );

  const worksheet = XLSX.utils.aoa_to_sheet([headerRow, ...bodyRows]);
  const colWidths = columns.map((col, colIdx) => {
    const maxLen = Math.max(
      col.header.length,
      ...bodyRows.map((r) => String(r[colIdx] ?? '').length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 40) };
  });
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${fileNamePrefix}_${getTodayISO()}.xlsx`);
}

/**
 * Exports any table dataset to a clean landscape PDF document with Pasmin branding header.
 */
export function exportToPdf<T>(
  rows: T[],
  columns: ExportColumn<T>[],
  title: string,
  fileNamePrefix: string,
  subtitle?: string
): void {
  const doc = new jsPDF({
    orientation: columns.length > 7 ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(`Pasmin Courier Management — ${title}`, 36, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    subtitle || `Generated on ${getTodayISO()} · Total Records: ${rows.length}`,
    36,
    54
  );

  const head = [columns.map((c) => c.header)];
  const body = rows.map((row) =>
    columns.map((c) => {
      const val = c.accessor(row);
      return val === null || val === undefined ? '' : String(val);
    })
  );

  autoTable(doc, {
    startY: 66,
    head,
    body,
    styles: {
      fontSize: columns.length > 10 ? 6.5 : 8,
      cellPadding: 4,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [219, 234, 254],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 36, right: 36 },
  });

  doc.save(`${fileNamePrefix}_${getTodayISO()}.pdf`);
}
