import React, { useCallback, useEffect, useState } from 'react';
import { Calculator, Check, Copy, Delete, CornerDownLeft, X } from 'lucide-react';
import { formatKRW } from '../utils/finance';

interface CalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyToEntry?: (amount: number) => void;
}

type BinaryOp = '+' | '-' | '*' | '/';

interface HistoryItem {
  expression: string;
  result: number;
}

const OP_LABEL: Record<BinaryOp, string> = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷',
};

function computeBinary(left: number, right: number, op: BinaryOp): number | null {
  switch (op) {
    case '+':
      return left + right;
    case '-':
      return left - right;
    case '*':
      return left * right;
    case '/':
      if (right === 0) return null;
      return left / right;
  }
}

function formatCalcNumber(num: number): string {
  if (!Number.isFinite(num)) return '오류';
  const rounded = Math.round(num * 100000000) / 100000000;
  const str = String(rounded);
  if (str.includes('.')) {
    const [intPart, decPart] = str.split('.');
    return `${Number(intPart).toLocaleString('ko-KR')}.${decPart}`;
  }
  return rounded.toLocaleString('ko-KR');
}

function formatDisplayInput(raw: string): string {
  if (raw === '오류') return '오류';
  const isNeg = raw.startsWith('-');
  const unsigned = isNeg ? raw.slice(1) : raw;
  const [intPart, decPart] = unsigned.split('.');
  const formattedInt = (intPart ? Number(intPart) : 0).toLocaleString('ko-KR');
  const prefix = isNeg ? '-' : '';
  return decPart !== undefined ? `${prefix}${formattedInt}.${decPart}` : `${prefix}${formattedInt}`;
}

export const CalculatorModal: React.FC<CalculatorModalProps> = ({
  isOpen,
  onClose,
  onApplyToEntry,
}) => {
  const [display, setDisplay] = useState('0');
  const [storedValue, setStoredValue] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<BinaryOp | null>(null);
  const [waitingForOperand, setWaitingForOperand] = useState(false);
  const [expressionHint, setExpressionHint] = useState('');
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [copied, setCopied] = useState(false);

  const currentNumeric = display === '오류' ? NaN : Number(display);
  const roundedPositiveAmount =
    Number.isFinite(currentNumeric) && Math.round(currentNumeric) > 0
      ? Math.round(currentNumeric)
      : 0;

  const handleClearAll = useCallback(() => {
    setDisplay('0');
    setStoredValue(null);
    setPendingOp(null);
    setWaitingForOperand(false);
    setExpressionHint('');
  }, []);

  const handleDigit = useCallback(
    (digit: string) => {
      if (display === '오류') {
        setDisplay(digit === '00' || digit === '000' ? '0' : digit);
        setStoredValue(null);
        setPendingOp(null);
        setWaitingForOperand(false);
        setExpressionHint('');
        return;
      }

      if (waitingForOperand) {
        const next = digit === '00' || digit === '000' ? '0' : digit;
        setDisplay(next);
        setWaitingForOperand(false);
        return;
      }

      if (display === '0') {
        if (digit === '0' || digit === '00' || digit === '000') return;
        setDisplay(digit);
        return;
      }

      if (display.replace(/[-.]/g, '').length >= 13) return;
      setDisplay(`${display}${digit}`);
    },
    [display, waitingForOperand]
  );

  const handleDecimal = useCallback(() => {
    if (display === '오류') {
      setDisplay('0.');
      setWaitingForOperand(false);
      return;
    }
    if (waitingForOperand) {
      setDisplay('0.');
      setWaitingForOperand(false);
      return;
    }
    if (!display.includes('.')) {
      setDisplay(`${display}.`);
    }
  }, [display, waitingForOperand]);

  const handleBackspace = useCallback(() => {
    if (display === '오류' || waitingForOperand) {
      setDisplay('0');
      setWaitingForOperand(false);
      return;
    }
    if (display.length <= 1 || (display.length === 2 && display.startsWith('-'))) {
      setDisplay('0');
      return;
    }
    setDisplay(display.slice(0, -1));
  }, [display, waitingForOperand]);

  const handleToggleSign = useCallback(() => {
    if (display === '오류' || display === '0') return;
    setDisplay(display.startsWith('-') ? display.slice(1) : `-${display}`);
  }, [display]);

  const handlePercent = useCallback(() => {
    if (display === '오류') return;
    const val = Number(display);
    if (!Number.isFinite(val)) return;
    const next =
      storedValue !== null && (pendingOp === '+' || pendingOp === '-')
        ? (storedValue * val) / 100
        : val / 100;
    const cleaned = Math.round(next * 100000000) / 100000000;
    setDisplay(String(cleaned));
  }, [display, pendingOp, storedValue]);

  const handleOperator = useCallback(
    (nextOp: BinaryOp) => {
      if (display === '오류') return;
      const inputVal = Number(display);
      if (!Number.isFinite(inputVal)) return;

      if (storedValue === null) {
        setStoredValue(inputVal);
        setPendingOp(nextOp);
        setWaitingForOperand(true);
        setExpressionHint(`${formatCalcNumber(inputVal)} ${OP_LABEL[nextOp]}`);
        return;
      }

      if (waitingForOperand && pendingOp) {
        setPendingOp(nextOp);
        setExpressionHint(`${formatCalcNumber(storedValue)} ${OP_LABEL[nextOp]}`);
        return;
      }

      if (pendingOp) {
        const computed = computeBinary(storedValue, inputVal, pendingOp);
        if (computed === null || !Number.isFinite(computed)) {
          setDisplay('오류');
          setStoredValue(null);
          setPendingOp(null);
          setWaitingForOperand(true);
          setExpressionHint('0으로 나눌 수 없습니다');
          return;
        }
        const cleaned = Math.round(computed * 100000000) / 100000000;
        setDisplay(String(cleaned));
        setStoredValue(cleaned);
        setPendingOp(nextOp);
        setWaitingForOperand(true);
        setExpressionHint(`${formatCalcNumber(cleaned)} ${OP_LABEL[nextOp]}`);
      }
    },
    [display, pendingOp, storedValue, waitingForOperand]
  );

  const handleEquals = useCallback(() => {
    if (display === '오류' || storedValue === null || pendingOp === null) return;
    const rightVal = Number(display);
    if (!Number.isFinite(rightVal)) return;

    const computed = computeBinary(storedValue, rightVal, pendingOp);
    if (computed === null || !Number.isFinite(computed)) {
      setDisplay('오류');
      setStoredValue(null);
      setPendingOp(null);
      setWaitingForOperand(true);
      setExpressionHint('0으로 나눌 수 없습니다');
      return;
    }

    const cleaned = Math.round(computed * 100000000) / 100000000;
    const exprText = `${formatCalcNumber(storedValue)} ${OP_LABEL[pendingOp]} ${formatCalcNumber(
      rightVal
    )}`;
    setHistory((prev) => [{ expression: exprText, result: cleaned }, ...prev].slice(0, 4));
    setExpressionHint(`${exprText} =`);
    setDisplay(String(cleaned));
    setStoredValue(null);
    setPendingOp(null);
    setWaitingForOperand(true);
  }, [display, pendingOp, storedValue]);

  const handleCopy = async () => {
    if (!Number.isFinite(currentNumeric)) return;
    const textToCopy = String(Math.round(currentNumeric));
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted iframe: still show no error
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        handleDecimal();
      } else if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') {
        e.preventDefault();
        handleOperator(e.key);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Delete' || e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleClearAll();
      } else if (e.key === '%') {
        e.preventDefault();
        handlePercent();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleBackspace,
    handleClearAll,
    handleDecimal,
    handleDigit,
    handleEquals,
    handleOperator,
    handlePercent,
    isOpen,
    onClose,
  ]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 no-print"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="calculator-modal-title"
        className="bg-white border border-slate-200 rounded-xl w-full max-w-sm shadow-xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-emerald-700" />
            <h3 id="calculator-modal-title" className="text-sm font-bold text-slate-900">
              청지기 가계부 계산기
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="계산기 닫기"
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Display */}
        <div className="p-5 space-y-4">
          <div className="bg-slate-900 text-white rounded-xl p-4 space-y-1 text-right">
            <p className="text-xs font-mono-num text-slate-400 min-h-[1rem] truncate">
              {expressionHint || '\u00A0'}
            </p>
            <p className="text-3xl font-bold font-mono-num tracking-tight break-all">
              {formatDisplayInput(display)}
            </p>
            <p className="text-[11px] font-mono-num text-emerald-400 min-h-[1rem]">
              {Number.isFinite(currentNumeric) && currentNumeric !== 0
                ? formatKRW(currentNumeric)
                : '0원'}
            </p>
          </div>

          {/* Keypad */}
          <div className="grid grid-cols-4 gap-2 font-mono-num">
            <button
              type="button"
              onClick={handleClearAll}
              className="h-11 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
            >
              C
            </button>
            <button
              type="button"
              onClick={handleToggleSign}
              className="h-11 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
            >
              ±
            </button>
            <button
              type="button"
              onClick={handlePercent}
              className="h-11 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
            >
              %
            </button>
            <button
              type="button"
              onClick={() => handleOperator('/')}
              className={`h-11 rounded-lg text-base font-bold transition-colors cursor-pointer ${
                pendingOp === '/' && waitingForOperand
                  ? 'bg-emerald-700 text-white'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
              }`}
            >
              ÷
            </button>

            {['7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-11 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-base font-semibold transition-colors cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('*')}
              className={`h-11 rounded-lg text-base font-bold transition-colors cursor-pointer ${
                pendingOp === '*' && waitingForOperand
                  ? 'bg-emerald-700 text-white'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
              }`}
            >
              ×
            </button>

            {['4', '5', '6'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-11 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-base font-semibold transition-colors cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('-')}
              className={`h-11 rounded-lg text-base font-bold transition-colors cursor-pointer ${
                pendingOp === '-' && waitingForOperand
                  ? 'bg-emerald-700 text-white'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
              }`}
            >
              −
            </button>

            {['1', '2', '3'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-11 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-base font-semibold transition-colors cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleOperator('+')}
              className={`h-11 rounded-lg text-base font-bold transition-colors cursor-pointer ${
                pendingOp === '+' && waitingForOperand
                  ? 'bg-emerald-700 text-white'
                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
              }`}
            >
              +
            </button>

            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-11 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-base font-semibold transition-colors cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => handleDigit('000')}
              className="h-11 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              000
            </button>
            <button
              type="button"
              onClick={handleDecimal}
              className="h-11 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-base font-bold transition-colors cursor-pointer"
            >
              .
            </button>
            <button
              type="button"
              onClick={handleEquals}
              className="h-11 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-base font-bold transition-colors cursor-pointer"
            >
              =
            </button>
          </div>

          {/* Backspace + Copy + Apply row */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBackspace}
              title="한 글자 지우기 (Backspace)"
              className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Delete className="w-3.5 h-3.5" />
              지우기
            </button>
            <button
              type="button"
              onClick={handleCopy}
              disabled={!Number.isFinite(currentNumeric)}
              className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>복사됨</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>결과 복사</span>
                </>
              )}
            </button>
            {onApplyToEntry && (
              <button
                type="button"
                disabled={roundedPositiveAmount <= 0}
                onClick={() => {
                  if (roundedPositiveAmount > 0) {
                    onApplyToEntry(roundedPositiveAmount);
                    onClose();
                  }
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                <CornerDownLeft className="w-3.5 h-3.5" />
                내역 금액에 적용
              </button>
            )}
          </div>

          {/* Recent Calculations */}
          {history.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1">
              <p className="text-[11px] font-medium text-slate-400">최근 계산 기록 (클릭 시 불러오기)</p>
              <div className="space-y-1">
                {history.map((item, idx) => (
                  <button
                    key={`${item.expression}-${idx}`}
                    type="button"
                    onClick={() => {
                      setDisplay(String(item.result));
                      setStoredValue(null);
                      setPendingOp(null);
                      setWaitingForOperand(false);
                      setExpressionHint(`${item.expression} =`);
                    }}
                    className="w-full flex items-center justify-between text-xs font-mono-num px-2.5 py-1 rounded-md hover:bg-slate-50 text-slate-600 cursor-pointer"
                  >
                    <span className="truncate mr-2">{item.expression}</span>
                    <span className="font-semibold text-slate-900 shrink-0">
                      {formatCalcNumber(item.result)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
