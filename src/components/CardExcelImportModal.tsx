import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  FileSpreadsheet,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { MAJOR_GROUP_META, MAJOR_GROUP_ORDER, PAYMENT_METHOD_ORDER } from '../data/defaults';
import {
  AccountCategory,
  LedgerEntry,
  MajorGroupKey,
  PaymentMethod,
  PaymentMethodItem,
} from '../types/stewardship';
import {
  AutoJournalizedRow,
  buildAutoJournalizedRows,
  CardColumnMapping,
  parseCardExcelFile,
  ParsedCardSheet,
} from '../utils/cardExcelParser';
import { formatKRW } from '../utils/finance';

interface CardExcelImportModalProps {
  accounts: AccountCategory[];
  paymentMethods?: PaymentMethodItem[];
  existingEntries: LedgerEntry[];
  onImportEntries: (entries: Omit<LedgerEntry, 'id'>[]) => void;
  onClose: () => void;
}

export const CardExcelImportModal: React.FC<CardExcelImportModalProps> = ({
  accounts,
  paymentMethods = [],
  existingEntries,
  onImportEntries,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [defaultPaymentMethod, setDefaultPaymentMethod] =
    useState<PaymentMethod>('신용카드');
  const [parsedSheet, setParsedSheet] = useState<ParsedCardSheet | null>(null);
  const [mapping, setMapping] = useState<CardColumnMapping | null>(null);
  const [showMappingControls, setShowMappingControls] = useState(false);

  const [rows, setRows] = useState<AutoJournalizedRow[]>([]);
  const [skippedSummaryCount, setSkippedSummaryCount] = useState(0);
  const [skippedInvalidCount, setSkippedInvalidCount] = useState(0);
  const [rowFilter, setRowFilter] = useState<'all' | 'matched' | 'fallback' | 'excluded'>('all');

  const activeAccounts = useMemo(
    () => accounts.filter((a) => a.isActive).sort((a, b) => a.order - b.order),
    [accounts]
  );

  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((pm) => pm.isActive).sort((a, b) => a.order - b.order),
    [paymentMethods]
  );

  const [defaultPaymentMethodId, setDefaultPaymentMethodId] = useState<string>(
    () => activePaymentMethods.find((pm) => pm.group === '신용카드')?.id || ''
  );

  const rebuildRows = (
    sheet: ParsedCardSheet,
    nextMapping: CardColumnMapping,
    paymentFallback: PaymentMethod,
    paymentIdFallback: string = defaultPaymentMethodId
  ) => {
    const built = buildAutoJournalizedRows(
      sheet,
      nextMapping,
      activeAccounts,
      existingEntries,
      paymentFallback,
      activePaymentMethods,
      paymentIdFallback
    );
    setRows(built.rows);
    setSkippedSummaryCount(built.skippedSummaryCount);
    setSkippedInvalidCount(built.skippedInvalidCount);
  };

  const handleFileSelected = async (file: File | undefined | null) => {
    if (!file) return;
    setErrorMsg(null);
    setIsParsing(true);
    try {
      const sheet = await parseCardExcelFile(file);
      const needsManualMap =
        sheet.mapping.dateIdx < 0 ||
        sheet.mapping.descriptionIdx < 0 ||
        sheet.mapping.amountIdx < 0;
      setParsedSheet(sheet);
      setMapping(sheet.mapping);
      setShowMappingControls(needsManualMap);
      rebuildRows(sheet, sheet.mapping, defaultPaymentMethod);
    } catch (err) {
      setParsedSheet(null);
      setMapping(null);
      setRows([]);
      setErrorMsg(
        err instanceof Error ? err.message : '엑셀 파일을 분석하는 중 오류가 발생했습니다.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleMappingChange = (key: keyof CardColumnMapping, colIdx: number) => {
    if (!parsedSheet || !mapping) return;
    const next = { ...mapping, [key]: colIdx };
    setMapping(next);
    rebuildRows(parsedSheet, next, defaultPaymentMethod);
  };

  const handleHeaderRowChange = (nextHeaderRowIdx: number) => {
    if (!parsedSheet) return;
    const rawHeaderRow = Array.isArray(parsedSheet.rawRows[nextHeaderRowIdx])
      ? parsedSheet.rawRows[nextHeaderRowIdx]
      : [];
    const maxCols = Math.max(rawHeaderRow.length, parsedSheet.headers.length);
    const nextHeaders = Array.from({ length: maxCols }, (_, idx) => {
      const txt = String(rawHeaderRow[idx] ?? '').trim();
      return txt || `열 ${idx + 1}`;
    });
    const nextSheet: ParsedCardSheet = {
      ...parsedSheet,
      headerRowIndex: nextHeaderRowIdx,
      headers: nextHeaders,
    };
    setParsedSheet(nextSheet);
    if (mapping) {
      rebuildRows(nextSheet, mapping, defaultPaymentMethod);
    }
  };

  const handleDefaultPaymentChange = (nextMethod: PaymentMethod) => {
    setDefaultPaymentMethod(nextMethod);
    const firstSub = activePaymentMethods.find((pm) => pm.group === nextMethod)?.id || '';
    setDefaultPaymentMethodId(firstSub);
    if (parsedSheet && mapping) {
      rebuildRows(parsedSheet, mapping, nextMethod, firstSub);
    }
  };

  const handleDefaultSubPaymentChange = (nextId: string) => {
    setDefaultPaymentMethodId(nextId);
    if (parsedSheet && mapping) {
      rebuildRows(parsedSheet, mapping, defaultPaymentMethod, nextId);
    }
  };

  const updateRow = (rowId: string, patch: Partial<AutoJournalizedRow>) => {
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  };

  const handleRowGroupChange = (rowId: string, nextGroup: MajorGroupKey) => {
    const firstAcct = activeAccounts.find((a) => a.group === nextGroup);
    updateRow(rowId, {
      group: nextGroup,
      accountId: firstAcct?.id || '',
    });
  };

  const filteredRows = useMemo(() => {
    if (rowFilter === 'all') return rows;
    if (rowFilter === 'matched') return rows.filter((r) => r.confidence !== 'fallback');
    if (rowFilter === 'fallback') return rows.filter((r) => r.confidence === 'fallback');
    return rows.filter((r) => r.isCancelled || r.isDuplicate);
  }, [rows, rowFilter]);

  const selectedRows = useMemo(
    () => rows.filter((r) => r.selected && r.accountId && r.amount > 0),
    [rows]
  );
  const selectedTotal = useMemo(
    () => selectedRows.reduce((sum, r) => sum + r.amount, 0),
    [selectedRows]
  );
  const matchedCount = rows.filter((r) => r.confidence !== 'fallback').length;
  const fallbackCount = rows.filter((r) => r.confidence === 'fallback').length;
  const excludedFlagCount = rows.filter((r) => r.isCancelled || r.isDuplicate).length;

  const handleConfirmImport = () => {
    if (selectedRows.length === 0) return;
    const payload: Omit<LedgerEntry, 'id'>[] = selectedRows.map((r) => ({
      date: r.date,
      group: r.group,
      accountId: r.accountId,
      description: r.description.trim() || '카드 이용내역',
      amount: r.amount,
      paymentMethod: r.paymentMethod,
      paymentMethodId: r.paymentMethodId || undefined,
      memo: r.memo || undefined,
    }));
    onImportEntries(payload);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-excel-import-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-6xl max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="card-excel-import-title"
                className="text-base font-bold text-slate-900"
              >
                카드사 이용내역 엑셀 불러오기 · 자동 분개
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                카드사 연말정산·이용내역 엑셀(.xlsx, .xls, .csv)을 올리면 가맹점과 업종을 분석해 6대 청지기 계정과목으로 자동 분류합니다.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Upload / File Dropzone */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFileSelected(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`lg:col-span-9 border-2 border-dashed rounded-xl px-5 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 cursor-pointer transition-colors ${
                isDragging
                  ? 'border-emerald-600 bg-emerald-50/70'
                  : 'border-slate-300 bg-slate-50/60 hover:border-emerald-500 hover:bg-emerald-50/30'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  handleFileSelected(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <div className="flex items-center gap-3 text-center sm:text-left">
                <Upload className="w-5 h-5 text-emerald-700 shrink-0 hidden sm:block" />
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {isParsing
                      ? '엑셀 파일을 분석하고 있습니다...'
                      : parsedSheet
                      ? `${parsedSheet.fileName} (${parsedSheet.sheetName})`
                      : '여기를 클릭하거나 엑셀 파일을 끌어다 놓으세요'}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    지원 형식: .xlsx, .xls, .csv · 비밀번호가 걸린 파일은 엑셀에서 암호 해제 후 저장해 올려주세요.
                  </p>
                </div>
              </div>
              <span className="px-3.5 py-2 text-xs font-semibold bg-white border border-slate-300 text-slate-700 rounded-lg whitespace-nowrap shrink-0">
                {parsedSheet ? '다른 파일 선택' : '파일 선택'}
              </span>
            </div>

            <div className="lg:col-span-3 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-center gap-2 bg-white">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  기본 결제수단 (주항목)
                </label>
                <select
                  value={defaultPaymentMethod}
                  onChange={(e) => handleDefaultPaymentChange(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  {PAYMENT_METHOD_ORDER.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
              {activePaymentMethods.some((pm) => pm.group === defaultPaymentMethod) && (
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    기본 세부 결제수단/계좌
                  </label>
                  <select
                    value={defaultPaymentMethodId}
                    onChange={(e) => handleDefaultSubPaymentChange(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="">미지정 ({defaultPaymentMethod})</option>
                    {activePaymentMethods
                      .filter((pm) => pm.group === defaultPaymentMethod)
                      .map((pm) => (
                        <option key={pm.id} value={pm.id}>
                          {pm.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}
              <p className="text-[11px] text-slate-400">
                체크/신용 구분이 없을 때 적용됩니다.
              </p>
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Parsed Summary & Column Mapping Controls */}
          {parsedSheet && mapping && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                  {parsedSheet.detectedIssuer && (
                    <>
                      <span className="font-semibold text-slate-900">
                        {parsedSheet.detectedIssuer}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="font-mono-num">
                    인식 건수 <strong className="text-slate-900">{rows.length}건</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 font-mono-num">
                    자동 분개 {matchedCount}건
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-mono-num">
                    직접 확인 {fallbackCount}건
                  </span>
                  {(excludedFlagCount > 0 || skippedSummaryCount > 0) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500 font-mono-num">
                        취소/중복/합계 제외 {excludedFlagCount + skippedSummaryCount}건
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowMappingControls(!showMappingControls)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  {showMappingControls ? '열 매핑 닫기' : '열 매핑 조정'}
                </button>
              </div>

              {showMappingControls && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-800">
                      카드사 엑셀 열 연결 설정
                    </p>
                    <span className="text-[11px] text-slate-500">
                      인식이 어긋난 경우 날짜·가맹점명·금액 열을 직접 지정하세요.
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        제목(헤더) 행
                      </label>
                      <select
                        value={parsedSheet.headerRowIndex}
                        onChange={(e) => handleHeaderRowChange(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                      >
                        {parsedSheet.rawRows.slice(0, 25).map((_, idx) => (
                          <option key={idx} value={idx}>
                            {idx + 1}행
                          </option>
                        ))}
                      </select>
                    </div>
                    {(
                      [
                        { key: 'dateIdx', label: '날짜 열 (필수)' },
                        { key: 'descriptionIdx', label: '가맹점/적요 열 (필수)' },
                        { key: 'amountIdx', label: '금액 열 (필수)' },
                        { key: 'categoryIdx', label: '업종/구분 열 (선택)' },
                        { key: 'cardNameIdx', label: '카드명/수단 열 (선택)' },
                      ] as { key: keyof CardColumnMapping; label: string }[]
                    ).map((field) => (
                      <div key={field.key}>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          {field.label}
                        </label>
                        <select
                          value={mapping[field.key]}
                          onChange={(e) =>
                            handleMappingChange(field.key, Number(e.target.value))
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                        >
                          <option value={-1}>선택 안 함</option>
                          {parsedSheet.headers.map((h, idx) => (
                            <option key={idx} value={idx}>
                              {idx + 1}. {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Preview Filters & Bulk Actions */}
              {rows.length > 0 ? (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                      {(
                        [
                          { id: 'all', label: `전체 (${rows.length})` },
                          { id: 'matched', label: `자동분개 (${matchedCount})` },
                          { id: 'fallback', label: `확인필요 (${fallbackCount})` },
                          { id: 'excluded', label: `제외대상 (${excludedFlagCount})` },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setRowFilter(tab.id)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            rowFilter === tab.id
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) =>
                            prev.map((r) => ({
                              ...r,
                              selected: !r.isCancelled && !r.isDuplicate,
                            }))
                          )
                        }
                        className="px-2.5 py-1.5 border border-slate-300 bg-white text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        정상 내역만 선택
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) => prev.map((r) => ({ ...r, selected: true })))
                        }
                        className="px-2.5 py-1.5 border border-slate-300 bg-white text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        전체 선택
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) => prev.map((r) => ({ ...r, selected: false })))
                        }
                        className="px-2.5 py-1.5 border border-slate-300 bg-white text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        선택 해제
                      </button>
                    </div>
                  </div>

                  {/* Preview Table */}
                  <div className="border border-slate-200 rounded-xl overflow-x-auto max-h-[380px] overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 z-10">
                        <tr>
                          <th className="py-2.5 pl-3 pr-2 text-center w-9">선택</th>
                          <th className="py-2.5 px-2.5 text-left whitespace-nowrap">날짜</th>
                          <th className="py-2.5 px-2.5 text-left min-w-[170px]">
                            가맹점 · 적요
                          </th>
                          <th className="py-2.5 px-2.5 text-left whitespace-nowrap">대분류</th>
                          <th className="py-2.5 px-2.5 text-left whitespace-nowrap">계정과목</th>
                          <th className="py-2.5 px-2.5 text-left whitespace-nowrap">결제수단</th>
                          <th className="py-2.5 px-2.5 text-right whitespace-nowrap">금액</th>
                          <th className="py-2.5 pl-2.5 pr-3 text-left whitespace-nowrap">상태</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRows.map((row) => {
                          const groupAccounts = activeAccounts.filter(
                            (a) => a.group === row.group
                          );
                          return (
                            <tr
                              key={row.rowId}
                              className={
                                !row.selected
                                  ? 'bg-slate-50/70 text-slate-400'
                                  : row.confidence === 'fallback'
                                  ? 'bg-amber-50/30 hover:bg-amber-50/50'
                                  : 'hover:bg-slate-50/80'
                              }
                            >
                              <td className="py-2 pl-3 pr-2 text-center">
                                <input
                                  type="checkbox"
                                  checked={row.selected}
                                  onChange={(e) =>
                                    updateRow(row.rowId, { selected: e.target.checked })
                                  }
                                  className="w-4 h-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer"
                                />
                              </td>
                              <td className="py-2 px-2.5 font-mono-num whitespace-nowrap text-slate-700">
                                {row.date}
                              </td>
                              <td className="py-2 px-2.5">
                                <input
                                  type="text"
                                  value={row.description}
                                  onChange={(e) =>
                                    updateRow(row.rowId, { description: e.target.value })
                                  }
                                  className="w-full min-w-[140px] px-2 py-1 text-xs border border-transparent hover:border-slate-300 focus:border-emerald-600 focus:outline-none rounded bg-transparent text-slate-900 font-medium"
                                />
                                {(row.categoryHint || row.cardName) && (
                                  <p className="text-[11px] text-slate-400 px-2 truncate max-w-[240px]">
                                    {[row.cardName, row.categoryHint].filter(Boolean).join(' · ')}
                                  </p>
                                )}
                              </td>
                              <td className="py-2 px-2.5 whitespace-nowrap">
                                <select
                                  value={row.group}
                                  onChange={(e) =>
                                    handleRowGroupChange(
                                      row.rowId,
                                      e.target.value as MajorGroupKey
                                    )
                                  }
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-800"
                                >
                                  {MAJOR_GROUP_ORDER.map((g) => (
                                    <option key={g} value={g}>
                                      {MAJOR_GROUP_META[g].label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-2 px-2.5 whitespace-nowrap">
                                <select
                                  value={row.accountId}
                                  onChange={(e) =>
                                    updateRow(row.rowId, { accountId: e.target.value })
                                  }
                                  className="px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-800 max-w-[140px]"
                                >
                                  {groupAccounts.map((acct) => (
                                    <option key={acct.id} value={acct.id}>
                                      {acct.name}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-2 px-2.5 whitespace-nowrap">
                                <div className="flex flex-col gap-1">
                                  <select
                                    value={row.paymentMethod}
                                    onChange={(e) => {
                                      const nextPm = e.target.value as PaymentMethod;
                                      const firstSub = activePaymentMethods.find(
                                        (pm) => pm.group === nextPm
                                      );
                                      updateRow(row.rowId, {
                                        paymentMethod: nextPm,
                                        paymentMethodId: firstSub?.id || undefined,
                                      });
                                    }}
                                    className="px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-800"
                                  >
                                    {PAYMENT_METHOD_ORDER.map((pm) => (
                                      <option key={pm} value={pm}>
                                        {pm}
                                      </option>
                                    ))}
                                  </select>
                                  {activePaymentMethods.some((pm) => pm.group === row.paymentMethod) && (
                                    <select
                                      value={row.paymentMethodId || ''}
                                      onChange={(e) =>
                                        updateRow(row.rowId, {
                                          paymentMethodId: e.target.value || undefined,
                                        })
                                      }
                                      className="px-2 py-1 text-[11px] border border-slate-200 rounded bg-slate-50 text-slate-700 max-w-[140px]"
                                    >
                                      <option value="">미지정</option>
                                      {activePaymentMethods
                                        .filter((pm) => pm.group === row.paymentMethod)
                                        .map((pm) => (
                                          <option key={pm.id} value={pm.id}>
                                            {pm.name}
                                          </option>
                                        ))}
                                    </select>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-2.5 text-right font-mono-num font-semibold text-slate-900 whitespace-nowrap">
                                {row.amount.toLocaleString('ko-KR')}원
                              </td>
                              <td className="py-2 pl-2.5 pr-3 whitespace-nowrap text-[11px]">
                                {row.isCancelled ? (
                                  <span className="text-red-700 font-medium">취소/환불</span>
                                ) : row.isDuplicate ? (
                                  <span className="text-amber-700 font-medium">중복 의심</span>
                                ) : row.confidence === 'fallback' ? (
                                  <span className="text-amber-700">기본분류</span>
                                ) : (
                                  <span className="text-emerald-700">
                                    자동 ({row.matchedKeyword})
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="border border-slate-200 rounded-xl py-10 text-center space-y-1.5">
                  <p className="text-sm font-semibold text-slate-800">
                    인식된 거래 내역이 없습니다
                  </p>
                  <p className="text-xs text-slate-500">
                    상단의 &lsquo;열 매핑 조정&rsquo;에서 제목(헤더) 행과 날짜·가맹점·금액 열이 올바르게 선택되었는지 확인해 주세요.
                    {skippedInvalidCount > 0 && ` (날짜/금액 미인식 ${skippedInvalidCount}행)`}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600 font-mono-num">
            {rows.length > 0 ? (
              <>
                선택된 내역{' '}
                <strong className="text-slate-900">{selectedRows.length}건</strong> · 총액{' '}
                <strong className="text-emerald-800">{formatKRW(selectedTotal)}</strong>
              </>
            ) : (
              <span>엑셀 파일을 업로드하면 자동 분개 미리보기가 표시됩니다.</span>
            )}
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              취소
            </button>
            <button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>선택 {selectedRows.length}건 가계부에 일괄 입력</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
