import { utils, writeFile, WorkSheet, CellObject } from 'xlsx-js-style';
import { MAJOR_GROUP_META } from '../data/defaults';
import { AccountCategory, MajorGroupKey, StewardshipAppState } from '../types/stewardship';
import { formatYM, getDaysInMonth } from './finance';

type StyledCell = CellObject & { s?: Record<string, unknown> };

const THIN_BORDER = {
  top: { style: 'thin', color: { rgb: '94A3B8' } },
  bottom: { style: 'thin', color: { rgb: '94A3B8' } },
  left: { style: 'thin', color: { rgb: '94A3B8' } },
  right: { style: 'thin', color: { rgb: '94A3B8' } },
};

const HEADER_FILL = { fgColor: { rgb: 'BCC6D4' }, patternType: 'solid' };
const SUBHEADER_FILL = { fgColor: { rgb: 'CFD7E3' }, patternType: 'solid' };
const DAY_INDEX_FILL = { fgColor: { rgb: 'E2E8F0' }, patternType: 'solid' };
const TOTAL_FILL = { fgColor: { rgb: 'CBD5E1' }, patternType: 'solid' };
const SUMMARY_LABEL_FILL = { fgColor: { rgb: 'D6DEE8' }, patternType: 'solid' };
const SUMMARY_SUB_FILL = { fgColor: { rgb: 'E8EDF3' }, patternType: 'solid' };
const ZEBRA_FILL = { fgColor: { rgb: 'F8FAFC' }, patternType: 'solid' };
const WHITE_FILL = { fgColor: { rgb: 'FFFFFF' }, patternType: 'solid' };

const BASE_FONT = { name: 'Malgun Gothic', sz: 10, color: { rgb: '1E293B' } };
const BOLD_FONT = { name: 'Malgun Gothic', sz: 10, bold: true, color: { rgb: '0F172A' } };

function colLetter(colIdx: number): string {
  let temp = colIdx;
  let letter = '';
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

function cellAddr(colIdx: number, rowIdx: number): string {
  return `${colLetter(colIdx)}${rowIdx + 1}`;
}

function setCell(ws: WorkSheet, colIdx: number, rowIdx: number, cell: StyledCell) {
  ws[cellAddr(colIdx, rowIdx)] = cell;
}

function applyBoxStyle(
  ws: WorkSheet,
  startCol: number,
  startRow: number,
  endCol: number,
  endRow: number,
  style: Record<string, unknown>
) {
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      const addr = cellAddr(c, r);
      const existing = ws[addr] as StyledCell | undefined;
      if (existing) {
        existing.s = { ...(existing.s || {}), ...style };
      } else {
        ws[addr] = { t: 's', v: '', s: style } as StyledCell;
      }
    }
  }
}

export function exportStewardshipLedgerExcel(state: StewardshipAppState): {
  fileName: string;
  entryCount: number;
} {
  const ym = state.selectedMonth;
  const daysInMonth = getDaysInMonth(ym);
  const monthEntries = state.entries.filter((e) => e.date.startsWith(ym));

  // Living accounts ordered by account configuration
  const activeLivingAccounts = state.accounts
    .filter((a) => a.group === 'living' && a.isActive)
    .sort((a, b) => a.order - b.order);

  const livingAccountIdSet = new Set(activeLivingAccounts.map((a) => a.id));
  const hasUnmappedLiving = monthEntries.some(
    (e) => e.group === 'living' && !livingAccountIdSet.has(e.accountId)
  );

  const livingColumns: { id: string; label: string }[] = activeLivingAccounts.map((a) => ({
    id: a.id,
    label: a.name,
  }));
  if (hasUnmappedLiving || livingColumns.length === 0) {
    livingColumns.push({ id: '__living_other__', label: '기타 생활비' });
  }

  // Columns: [Day] + [1..5 Major Groups] + [6. Living sub-accounts...]
  const GROUP_COLS: { key: MajorGroupKey; label: string }[] = [
    { key: 'income', label: '1. 수입' },
    { key: 'giving', label: '2. 드림/나눔' },
    { key: 'tax', label: '3. 세금/공제' },
    { key: 'savings', label: '4. 저축/투자' },
    { key: 'debt', label: '5. 부채상환' },
  ];

  const totalCols = 1 + GROUP_COLS.length + livingColumns.length;
  const lastColIdx = totalCols - 1;
  const livingStartCol = 1 + GROUP_COLS.length;

  // Build daily matrix [day 1..daysInMonth][colIdx]
  const matrix: number[][] = Array.from({ length: daysInMonth }, () =>
    Array.from({ length: totalCols }, () => 0)
  );

  const livingColIndexMap = new Map<string, number>();
  livingColumns.forEach((col, i) => livingColIndexMap.set(col.id, livingStartCol + i));

  for (const entry of monthEntries) {
    const rawDay = Number(entry.date.split('-')[2]);
    const day = Number.isFinite(rawDay)
      ? Math.min(daysInMonth, Math.max(1, Math.trunc(rawDay)))
      : 1;
    const rowIdx = day - 1;

    if (entry.group === 'living') {
      const targetCol =
        livingColIndexMap.get(entry.accountId) ??
        livingColIndexMap.get('__living_other__') ??
        livingStartCol;
      matrix[rowIdx][targetCol] += entry.amount;
    } else {
      const groupIdx = GROUP_COLS.findIndex((g) => g.key === entry.group);
      if (groupIdx >= 0) {
        matrix[rowIdx][1 + groupIdx] += entry.amount;
      }
    }
  }

  // Column sums for cached formula values
  const colSums: number[] = Array.from({ length: totalCols }, (_, c) =>
    matrix.reduce((acc, r) => acc + r[c], 0)
  );
  const totalIncome = colSums[1];
  const totalGiving = colSums[2];
  const totalTax = colSums[3];
  const totalSavings = colSums[4];
  const totalDebt = colSums[5];
  const totalLiving = colSums.slice(livingStartCol).reduce((acc, v) => acc + v, 0);
  const totalExpense = totalGiving + totalTax + totalSavings + totalDebt + totalLiving;
  const balance = totalIncome - totalExpense;

  const ws: WorkSheet = {};
  const merges: { s: { r: number; c: number }; e: { r: number; c: number } }[] = [];

  // Row 0: Title
  setCell(ws, 0, 0, {
    t: 's',
    v: `30일 청지기 가계부 (${formatYM(ym)})`,
    s: {
      font: { name: 'Malgun Gothic', sz: 15, bold: true, color: { rgb: '0F172A' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    },
  });
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: lastColIdx } });

  // Row 1: Date & Unit
  const now = new Date();
  setCell(ws, 0, 1, {
    t: 's',
    v: `작성일 ${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일`,
    s: {
      font: { name: 'Malgun Gothic', sz: 9, color: { rgb: '475569' } },
      alignment: { horizontal: 'left', vertical: 'center' },
    },
  });
  merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: 4 } });

  setCell(ws, lastColIdx - 1, 1, {
    t: 's',
    v: '단위: 원',
    s: {
      font: { name: 'Malgun Gothic', sz: 9, color: { rgb: '475569' } },
      alignment: { horizontal: 'right', vertical: 'center' },
    },
  });
  merges.push({ s: { r: 1, c: lastColIdx - 1 }, e: { r: 1, c: lastColIdx } });

  // Rows 2-3: Two-row Table Header
  const headerTopStyle = {
    font: BOLD_FONT,
    fill: HEADER_FILL,
    border: THIN_BORDER,
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  };
  const headerSubStyle = {
    font: BOLD_FONT,
    fill: SUBHEADER_FILL,
    border: THIN_BORDER,
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
  };

  setCell(ws, 0, 2, {
    t: 's',
    v: '대분류\n재정사용도\n범위/일자',
    s: { ...headerTopStyle, font: { ...BOLD_FONT, sz: 9 } },
  });
  merges.push({ s: { r: 2, c: 0 }, e: { r: 3, c: 0 } });
  applyBoxStyle(ws, 0, 2, 0, 3, {
    ...headerTopStyle,
    font: { ...BOLD_FONT, sz: 9 },
  });

  GROUP_COLS.forEach((grp, idx) => {
    const col = 1 + idx;
    setCell(ws, col, 2, { t: 's', v: grp.label, s: headerTopStyle });
    merges.push({ s: { r: 2, c: col }, e: { r: 3, c: col } });
    applyBoxStyle(ws, col, 2, col, 3, headerTopStyle);
  });

  setCell(ws, livingStartCol, 2, { t: 's', v: '6. 생활비', s: headerTopStyle });
  if (lastColIdx > livingStartCol) {
    merges.push({ s: { r: 2, c: livingStartCol }, e: { r: 2, c: lastColIdx } });
  }
  applyBoxStyle(ws, livingStartCol, 2, lastColIdx, 2, headerTopStyle);

  livingColumns.forEach((colInfo, idx) => {
    const col = livingStartCol + idx;
    setCell(ws, col, 3, { t: 's', v: colInfo.label, s: headerSubStyle });
  });

  // Rows 4 .. 4 + daysInMonth - 1: Daily grid
  const firstDayRowIdx = 4;
  const lastDayRowIdx = firstDayRowIdx + daysInMonth - 1;
  const firstDayExcelRow = firstDayRowIdx + 1;
  const lastDayExcelRow = lastDayRowIdx + 1;

  for (let d = 0; d < daysInMonth; d++) {
    const r = firstDayRowIdx + d;
    const rowFill = d % 2 === 1 ? ZEBRA_FILL : WHITE_FILL;

    setCell(ws, 0, r, {
      t: 'n',
      v: d + 1,
      s: {
        font: BASE_FONT,
        fill: DAY_INDEX_FILL,
        border: THIN_BORDER,
        alignment: { horizontal: 'center', vertical: 'center' },
        numFmt: '0',
      },
    });

    for (let c = 1; c < totalCols; c++) {
      const val = matrix[d][c];
      if (val > 0) {
        setCell(ws, c, r, {
          t: 'n',
          v: val,
          s: {
            font: BASE_FONT,
            fill: rowFill,
            border: THIN_BORDER,
            alignment: { horizontal: 'right', vertical: 'center' },
            numFmt: '#,##0',
          },
        });
      } else {
        setCell(ws, c, r, {
          t: 's',
          v: '',
          s: {
            font: BASE_FONT,
            fill: rowFill,
            border: THIN_BORDER,
            alignment: { horizontal: 'right', vertical: 'center' },
          },
        });
      }
    }
  }

  // Sum row
  const sumRowIdx = lastDayRowIdx + 1;
  const sumExcelRow = sumRowIdx + 1;
  setCell(ws, 0, sumRowIdx, {
    t: 's',
    v: '합계',
    s: {
      font: BOLD_FONT,
      fill: TOTAL_FILL,
      border: THIN_BORDER,
      alignment: { horizontal: 'center', vertical: 'center' },
    },
  });

  for (let c = 1; c < totalCols; c++) {
    const colChar = colLetter(c);
    setCell(ws, c, sumRowIdx, {
      t: 'n',
      v: colSums[c],
      f: `SUM(${colChar}${firstDayExcelRow}:${colChar}${lastDayExcelRow})`,
      s: {
        font: BOLD_FONT,
        fill: TOTAL_FILL,
        border: THIN_BORDER,
        alignment: { horizontal: 'right', vertical: 'center' },
        numFmt: '#,##0',
      },
    });
  }

  // Bottom Summary Section
  const sRow = sumRowIdx + 2; // blank row gap above
  const incomeSumRef = `B${sumExcelRow}`;
  const livingStartLetter = colLetter(livingStartCol);
  const lastColLetter = colLetter(lastColIdx);

  const summaryLabelStyle = {
    font: BOLD_FONT,
    fill: SUMMARY_LABEL_FILL,
    border: THIN_BORDER,
    alignment: { horizontal: 'center', vertical: 'center' },
  };
  const summarySubHeaderStyle = {
    font: BOLD_FONT,
    fill: SUMMARY_SUB_FILL,
    border: THIN_BORDER,
    alignment: { horizontal: 'center', vertical: 'center' },
  };
  const summaryValStyle = {
    font: BOLD_FONT,
    fill: WHITE_FILL,
    border: THIN_BORDER,
    alignment: { horizontal: 'right', vertical: 'center' },
    numFmt: '#,##0',
  };
  const summaryPctStyle = {
    font: BASE_FONT,
    fill: WHITE_FILL,
    border: THIN_BORDER,
    alignment: { horizontal: 'right', vertical: 'center' },
    numFmt: '0.00%',
  };

  const leftBlocks: {
    startCol: number;
    rowOffset: number;
    label: string;
    sumFormula: string;
    cachedSum: number;
    pctFmt?: string;
  }[] = [
    {
      startCol: 0,
      rowOffset: 0,
      label: '1. 수입',
      sumFormula: `B${sumExcelRow}`,
      cachedSum: totalIncome,
      pctFmt: '0%',
    },
    {
      startCol: 3,
      rowOffset: 0,
      label: '2. 드림/나눔',
      sumFormula: `C${sumExcelRow}`,
      cachedSum: totalGiving,
    },
    {
      startCol: 6,
      rowOffset: 0,
      label: '3. 세금/공제',
      sumFormula: `D${sumExcelRow}`,
      cachedSum: totalTax,
    },
    {
      startCol: 0,
      rowOffset: 2,
      label: '4. 저축/투자',
      sumFormula: `E${sumExcelRow}`,
      cachedSum: totalSavings,
    },
    {
      startCol: 3,
      rowOffset: 2,
      label: '5. 부채상환',
      sumFormula: `F${sumExcelRow}`,
      cachedSum: totalDebt,
    },
    {
      startCol: 6,
      rowOffset: 2,
      label: '6. 생활비',
      sumFormula: `SUM(${livingStartLetter}${sumExcelRow}:${lastColLetter}${sumExcelRow})`,
      cachedSum: totalLiving,
    },
  ];

  for (const blk of leftBlocks) {
    const rTop = sRow + blk.rowOffset;
    const rBot = rTop + 1;
    const cLabel = blk.startCol;
    const cSum = blk.startCol + 1;
    const cPct = blk.startCol + 2;

    setCell(ws, cLabel, rTop, { t: 's', v: blk.label, s: summaryLabelStyle });
    merges.push({ s: { r: rTop, c: cLabel }, e: { r: rBot, c: cLabel } });
    applyBoxStyle(ws, cLabel, rTop, cLabel, rBot, summaryLabelStyle);

    setCell(ws, cSum, rTop, { t: 's', v: '합계', s: summarySubHeaderStyle });
    setCell(ws, cPct, rTop, { t: 's', v: '(%)', s: summarySubHeaderStyle });

    setCell(ws, cSum, rBot, {
      t: 'n',
      v: blk.cachedSum,
      f: blk.sumFormula,
      s: summaryValStyle,
    });

    const pctVal = totalIncome > 0 ? blk.cachedSum / totalIncome : 0;
    setCell(ws, cPct, rBot, {
      t: 'n',
      v: pctVal,
      f: `IF(${incomeSumRef}>0,(${blk.sumFormula})/${incomeSumRef},0)`,
      s: blk.pctFmt ? { ...summaryPctStyle, numFmt: blk.pctFmt } : summaryPctStyle,
    });
  }

  // Right Grand Summary (수입총액, 지출총액, 잔액)
  // Place alongside left blocks in cols 10..lastColIdx when wide enough; otherwise stack cleanly below.
  const canPlaceRightInline = lastColIdx >= 13;
  const rStart = canPlaceRightInline ? sRow : sRow + 5;
  const cRightStart = canPlaceRightInline ? Math.max(10, lastColIdx - 5) : 0;
  const cRightEnd = canPlaceRightInline ? lastColIdx : Math.min(8, lastColIdx);
  const spanWidth = cRightEnd - cRightStart + 1;
  const labelSpanEnd = cRightStart + Math.max(0, Math.floor(spanWidth / 3) - 1);
  const sumSpanStart = labelSpanEnd + 1;
  const sumSpanEnd = sumSpanStart + Math.max(0, Math.floor((spanWidth - (labelSpanEnd - cRightStart + 1)) / 2) - 1);
  const pctSpanStart = sumSpanEnd + 1;
  const pctSpanEnd = cRightEnd;

  // Header row for right summary
  setCell(ws, cRightStart, rStart, { t: 's', v: '총괄 구분', s: summaryLabelStyle });
  if (labelSpanEnd > cRightStart) {
    merges.push({ s: { r: rStart, c: cRightStart }, e: { r: rStart, c: labelSpanEnd } });
  }
  applyBoxStyle(ws, cRightStart, rStart, labelSpanEnd, rStart, summaryLabelStyle);

  setCell(ws, sumSpanStart, rStart, { t: 's', v: '합계', s: summarySubHeaderStyle });
  if (sumSpanEnd > sumSpanStart) {
    merges.push({ s: { r: rStart, c: sumSpanStart }, e: { r: rStart, c: sumSpanEnd } });
  }
  applyBoxStyle(ws, sumSpanStart, rStart, sumSpanEnd, rStart, summarySubHeaderStyle);

  setCell(ws, pctSpanStart, rStart, { t: 's', v: '(%)', s: summarySubHeaderStyle });
  if (pctSpanEnd > pctSpanStart) {
    merges.push({ s: { r: rStart, c: pctSpanStart }, e: { r: rStart, c: pctSpanEnd } });
  }
  applyBoxStyle(ws, pctSpanStart, rStart, pctSpanEnd, rStart, summarySubHeaderStyle);

  const incomeTotalCellRef = cellAddr(sumSpanStart, rStart + 1);
  const expenseTotalCellRef = cellAddr(sumSpanStart, rStart + 2);

  const rightRows: {
    rowOffset: number;
    label: string;
    formula: string;
    cachedVal: number;
    pctFormula: string;
    cachedPct: number;
    pctFmt: string;
  }[] = [
    {
      rowOffset: 1,
      label: '수입총액',
      formula: incomeSumRef,
      cachedVal: totalIncome,
      pctFormula: `IF(${incomeSumRef}>0,1,0)`,
      cachedPct: totalIncome > 0 ? 1 : 0,
      pctFmt: '0%',
    },
    {
      rowOffset: 2,
      label: '지출총액',
      formula: `SUM(C${sumExcelRow}:${lastColLetter}${sumExcelRow})`,
      cachedVal: totalExpense,
      pctFormula: `IF(${incomeTotalCellRef}>0,${expenseTotalCellRef}/${incomeTotalCellRef},0)`,
      cachedPct: totalIncome > 0 ? totalExpense / totalIncome : 0,
      pctFmt: '0.0%',
    },
    {
      rowOffset: 3,
      label: '잔액',
      formula: `${incomeTotalCellRef}-${expenseTotalCellRef}`,
      cachedVal: balance,
      pctFormula: `IF(${incomeTotalCellRef}>0,(${incomeTotalCellRef}-${expenseTotalCellRef})/${incomeTotalCellRef},0)`,
      cachedPct: totalIncome > 0 ? balance / totalIncome : 0,
      pctFmt: '0.00%',
    },
  ];

  for (const rr of rightRows) {
    const r = rStart + rr.rowOffset;
    setCell(ws, cRightStart, r, { t: 's', v: rr.label, s: summaryLabelStyle });
    if (labelSpanEnd > cRightStart) {
      merges.push({ s: { r, c: cRightStart }, e: { r, c: labelSpanEnd } });
    }
    applyBoxStyle(ws, cRightStart, r, labelSpanEnd, r, summaryLabelStyle);

    setCell(ws, sumSpanStart, r, {
      t: 'n',
      v: rr.cachedVal,
      f: rr.formula,
      s: summaryValStyle,
    });
    if (sumSpanEnd > sumSpanStart) {
      merges.push({ s: { r, c: sumSpanStart }, e: { r, c: sumSpanEnd } });
    }
    applyBoxStyle(ws, sumSpanStart, r, sumSpanEnd, r, summaryValStyle);

    setCell(ws, pctSpanStart, r, {
      t: 'n',
      v: rr.cachedPct,
      f: rr.pctFormula,
      s: { ...summaryPctStyle, numFmt: rr.pctFmt },
    });
    if (pctSpanEnd > pctSpanStart) {
      merges.push({ s: { r, c: pctSpanStart }, e: { r, c: pctSpanEnd } });
    }
    applyBoxStyle(ws, pctSpanStart, r, pctSpanEnd, r, {
      ...summaryPctStyle,
      numFmt: rr.pctFmt,
    });
  }

  const lastContentRow = Math.max(sRow + 3, rStart + 3);
  ws['!ref'] = `A1:${colLetter(lastColIdx)}${lastContentRow + 1}`;
  ws['!merges'] = merges;
  ws['!cols'] = [
    { wch: 13 },
    ...Array.from({ length: totalCols - 1 }, () => ({ wch: 13 })),
  ];
  ws['!rows'] = [
    { hpt: 28 }, // Title
    { hpt: 18 }, // Date / Unit
    { hpt: 22 }, // Header row 1
    { hpt: 24 }, // Header row 2
  ];

  // Sheet 2: Itemized detail transactions for reference
  const accountMap = new Map<string, AccountCategory>(state.accounts.map((a) => [a.id, a]));
  const paymentMethodMap = new Map((state.paymentMethods || []).map((pm) => [pm.id, pm]));
  const detailRows: unknown[][] = [
    ['날짜', '대분류', '계정과목', '적요', '결제수단', '금액', '메모'],
    ...monthEntries
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => {
        const pmItem = e.paymentMethodId ? paymentMethodMap.get(e.paymentMethodId) : undefined;
        const paymentDisplay = pmItem ? `${e.paymentMethod} (${pmItem.name})` : e.paymentMethod;
        return [
          e.date,
          MAJOR_GROUP_META[e.group].label,
          accountMap.get(e.accountId)?.name || '',
          e.description,
          paymentDisplay,
          e.group === 'income' ? e.amount : -e.amount,
          e.memo || '',
        ];
      }),
  ];
  const detailSheet = utils.aoa_to_sheet(detailRows);
  detailSheet['!cols'] = [
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 28 },
    { wch: 22 },
    { wch: 14 },
    { wch: 28 },
  ];

  const wb = utils.book_new();
  utils.book_append_sheet(wb, ws, '30일 청지기 가계부');
  utils.book_append_sheet(wb, detailSheet, '상세 거래내역');

  const fileName = `30일_청지기_가계부_${ym}.xlsx`;
  writeFile(wb, fileName);

  return { fileName, entryCount: monthEntries.length };
}
