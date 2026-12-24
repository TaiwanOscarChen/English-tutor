import React, { useMemo, useState } from 'react';
import { QrCode, Copy, Check, Link2, Upload, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  createProgressBackupPayload,
  encodeProgressSyncCode,
  PROGRESS_SYNC_CODE_PREFIX,
  restoreProgressBackup,
} from '../utils/progressBackup';
import { URL_SYNC_HASH_PREFIX } from '../utils/storage';
import { playSnap, playSuccess } from '../utils/uiSound';

// ---------------------------------------------------------------------------
// Pure-Frontend Real Scannable QR Code Matrix Generator (Byte Mode, ECC Level L)
// Zero external dependencies, $0 pure frontend!
// ---------------------------------------------------------------------------

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeRemainder(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j++) {
      res[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return res;
}

interface QrVersionSpec {
  version: number;
  size: number;
  totalCodewords: number;
  ecPerBlock: number;
  blocks: Array<{ count: number; dataCw: number }>;
  align: number[];
}

// Level L specs for QR versions 1..15 (supports up to 520 bytes)
const QR_SPECS_L: QrVersionSpec[] = [
  { version: 1, size: 21, totalCodewords: 26, ecPerBlock: 7, blocks: [{ count: 1, dataCw: 19 }], align: [] },
  { version: 2, size: 25, totalCodewords: 44, ecPerBlock: 10, blocks: [{ count: 1, dataCw: 34 }], align: [6, 18] },
  { version: 3, size: 29, totalCodewords: 70, ecPerBlock: 15, blocks: [{ count: 1, dataCw: 55 }], align: [6, 22] },
  { version: 4, size: 33, totalCodewords: 100, ecPerBlock: 20, blocks: [{ count: 1, dataCw: 80 }], align: [6, 26] },
  { version: 5, size: 37, totalCodewords: 134, ecPerBlock: 26, blocks: [{ count: 1, dataCw: 108 }], align: [6, 30] },
  { version: 6, size: 41, totalCodewords: 172, ecPerBlock: 18, blocks: [{ count: 2, dataCw: 68 }], align: [6, 34] },
  { version: 7, size: 45, totalCodewords: 196, ecPerBlock: 20, blocks: [{ count: 2, dataCw: 78 }], align: [6, 22, 38] },
  { version: 8, size: 49, totalCodewords: 242, ecPerBlock: 24, blocks: [{ count: 2, dataCw: 97 }], align: [6, 24, 42] },
  { version: 9, size: 53, totalCodewords: 292, ecPerBlock: 30, blocks: [{ count: 2, dataCw: 116 }], align: [6, 26, 46] },
  { version: 10, size: 57, totalCodewords: 346, ecPerBlock: 18, blocks: [{ count: 2, dataCw: 68 }, { count: 2, dataCw: 69 }], align: [6, 28, 50] },
  { version: 11, size: 61, totalCodewords: 404, ecPerBlock: 20, blocks: [{ count: 4, dataCw: 81 }], align: [6, 30, 54] },
  { version: 12, size: 65, totalCodewords: 466, ecPerBlock: 24, blocks: [{ count: 2, dataCw: 92 }, { count: 2, dataCw: 93 }], align: [6, 32, 58] },
  { version: 13, size: 69, totalCodewords: 532, ecPerBlock: 26, blocks: [{ count: 4, dataCw: 107 }], align: [6, 34, 62] },
  { version: 14, size: 73, totalCodewords: 581, ecPerBlock: 30, blocks: [{ count: 3, dataCw: 115 }, { count: 1, dataCw: 116 }], align: [6, 26, 46, 66] },
  { version: 15, size: 77, totalCodewords: 655, ecPerBlock: 22, blocks: [{ count: 5, dataCw: 87 }, { count: 1, dataCw: 88 }], align: [6, 26, 48, 70] },
];

export function encodeCompactQrMatrix(text: string): boolean[][] | null {
  const bytes =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(text)
      : Uint8Array.from(Array.from(text).map((c) => c.charCodeAt(0) & 0xff));

  const spec = QR_SPECS_L.find((s) => {
    const dataCapacity = s.blocks.reduce((sum, b) => sum + b.count * b.dataCw, 0);
    const charCountBits = s.version <= 9 ? 8 : 16;
    const neededBits = 4 + charCountBits + bytes.length * 8;
    return neededBits <= dataCapacity * 8;
  });
  if (!spec) return null;

  const dataCapacity = spec.blocks.reduce((sum, b) => sum + b.count * b.dataCw, 0);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Byte mode indicator 0100
  pushBits(0b0100, 4);
  pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  // Terminator & padding
  const maxBits = dataCapacity * 8;
  const term = Math.min(4, maxBits - bits.length);
  pushBits(0, term);
  while (bits.length % 8 !== 0) bits.push(0);
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < maxBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx++;
  }

  const dataBytes = new Uint8Array(dataCapacity);
  for (let i = 0; i < dataCapacity; i++) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i * 8 + j];
    dataBytes[i] = val;
  }

  // Split into blocks & compute RS ECC
  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;
  for (const grp of spec.blocks) {
    for (let i = 0; i < grp.count; i++) {
      const slice = dataBytes.subarray(offset, offset + grp.dataCw);
      offset += grp.dataCw;
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeRemainder(slice, spec.ecPerBlock));
    }
  }

  // Interleave codewords
  const finalCw: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) finalCw.push(blk[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const ec of ecBlocks) finalCw.push(ec[i]);
  }

  const size = spec.size;
  const modules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunc: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = dark;
      isFunc[r][c] = true;
    }
  };

  // Finder patterns + separators
  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        const dark = dist !== 2 && dist !== 4;
        setFunc(r, c, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  // Alignment patterns
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (isFunc[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(ar + dr, ac + dc, dist !== 1);
        }
      }
    }
  }

  // Reserve format info + dark module
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false);
    if (!isFunc[i][8]) setFunc(i, 8, false);
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false);
    if (!isFunc[i][8]) setFunc(i, 8, false);
  }
  setFunc(size - 8, 8, true);

  // Version info for v >= 7
  if (spec.version >= 7) {
    let rem = spec.version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
    const vBits = (spec.version << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = ((vBits >> i) & 1) === 1;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunc(a, b, bit);
      setFunc(b, a, bit);
    }
  }

  // Place data bits in zigzag
  let bitIdx = 0;
  const totalBits = finalCw.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      const upward = ((right + 1) & 2) === 0;
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFunc[r][c]) continue;
        let dark = false;
        if (bitIdx < totalBits) {
          dark = ((finalCw[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx++;
        }
        // Apply mask pattern 0: (r + c) % 2 === 0
        if ((r + c) % 2 === 0) dark = !dark;
        modules[r][c] = dark;
      }
    }
  }

  // Write Format Information for Level L (01) + Mask 0 (000) -> data=01000
  // Precomputed BCH(15,5) masked format bits for L + Mask 0 = 0b111011111000100 (0x77C4)
  const formatBits = 0x77c4;
  for (let i = 0; i <= 5; i++) modules[8][i] = ((formatBits >> (14 - i)) & 1) === 1;
  modules[8][7] = ((formatBits >> 8) & 1) === 1;
  modules[8][8] = ((formatBits >> 7) & 1) === 1;
  modules[7][8] = ((formatBits >> 6) & 1) === 1;
  for (let i = 9; i < 15; i++) modules[14 - i][8] = ((formatBits >> (14 - i)) & 1) === 1;

  for (let i = 0; i < 8; i++) modules[8][size - 1 - i] = ((formatBits >> i) & 1) === 1;
  for (let i = 8; i < 15; i++) modules[size - 15 + i][8] = ((formatBits >> i) & 1) === 1;

  return modules;
}

/**
 * Build a compact wireless sync payload focusing on core progress, pins, bookmarks & custom cards
 * so it stays compact enough to scan directly via QR code on phone cameras!
 */
export function buildCompactWirelessSyncUrl(): {
  fullCode: string;
  compactCode: string;
  syncUrl: string;
  fitsQr: boolean;
} {
  const fullCode = encodeProgressSyncCode();
  const payload = createProgressBackupPayload();

  // Pick compact essential keys for QR so QR remains easy for mobile cameras to scan
  const priorityKeys = [
    'fse_streak',
    'fse_speech_speed',
    'fse_pinned_nemesis_v2',
    'fse_bookmarks',
    'fse_custom_field_cards_v1',
    'fse_card_custom_overrides_v1',
  ];

  const compactKeys: Record<string, string> = {};
  for (const key of priorityKeys) {
    if (typeof payload.keys[key] === 'string' && payload.keys[key].length < 280) {
      compactKeys[key] = payload.keys[key];
    }
  }
  if (Object.keys(compactKeys).length === 0) {
    compactKeys['fse_speech_speed'] = payload.keys['fse_speech_speed'] || '0.75';
  }

  const compactPayload = {
    schemaVersion: payload.schemaVersion,
    app: payload.app,
    exportedAt: payload.exportedAt,
    keys: compactKeys,
  };

  const json = JSON.stringify(compactPayload);
  let b64 = '';
  if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    b64 = btoa(binary);
  }
  const compactCode = `${PROGRESS_SYNC_CODE_PREFIX}${b64}`;
  const originBase =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://fse.studio/';
  const syncUrl = `${originBase}${URL_SYNC_HASH_PREFIX}${encodeURIComponent(compactCode)}`;
  const fitsQr = syncUrl.length <= 490;

  return { fullCode, compactCode, syncUrl, fitsQr };
}

export const SyncQrPanel: React.FC = () => {
  const [copiedType, setCopiedType] = useState<'url' | 'code' | null>(null);
  const [pasteValue, setPasteValue] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const syncBundle = useMemo(() => buildCompactWirelessSyncUrl(), []);
  const qrMatrix = useMemo(() => {
    const target = syncBundle.fitsQr ? syncBundle.syncUrl : syncBundle.compactCode;
    return encodeCompactQrMatrix(target);
  }, [syncBundle]);

  const copyText = async (text: string, kind: 'url' | 'code') => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      playSuccess();
      setCopiedType(kind);
      setFeedback({
        ok: true,
        text:
          kind === 'url'
            ? '已複製無線同步連結！在手機瀏覽器貼上開啟就會自動匯入。'
            : '已複製完整短同步碼！到另一台裝置貼上即可還原。',
      });
      setTimeout(() => setCopiedType(null), 2200);
    } catch {
      setFeedback({ ok: false, text: '瀏覽器限制剪貼簿，請直接掃描上方 QR Code。' });
    }
  };

  const handleApplyPasted = () => {
    let raw = pasteValue.trim();
    if (!raw) return;
    // Also support pasting full #sync= URL directly
    const hashPos = raw.indexOf(URL_SYNC_HASH_PREFIX);
    if (hashPos !== -1) {
      raw = decodeURIComponent(raw.slice(hashPos + URL_SYNC_HASH_PREFIX.length)).trim();
    }
    const res = restoreProgressBackup(raw);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || '同步碼格式無效。' });
      return;
    }
    playSuccess();
    setPasteValue('');
    setFeedback({ ok: true, text: `同步成功（已還原 ${res.restoredKeys} 項），正在重新整理…` });
    setTimeout(() => {
      try {
        window.location.reload();
      } catch {}
    }, 850);
  };

  const matrixSize = qrMatrix?.length || 0;

  return (
    <div className="rounded-xl bg-slate-900 border border-slate-800 p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
          <QrCode className="w-4 h-4 text-amber-400 shrink-0" />
          <span>免伺服器 QR 無線同步</span>
        </div>
        <span className="text-[11px] text-slate-400">純前端 $0</span>
      </div>

      <p className="text-[11px] text-slate-400 leading-relaxed">
        手機相機掃描下方 QR Code，即可免登入把語速、釘選死敵句、收藏與自訂卡帶到另一台裝置。
      </p>

      {qrMatrix && matrixSize > 0 && (
        <div className="flex justify-center">
          <div className="p-2.5 rounded-xl bg-white shadow-inner">
            <svg
              viewBox={`0 0 ${matrixSize + 4} ${matrixSize + 4}`}
              className="w-40 h-40 block"
              shapeRendering="crispEdges"
              role="img"
              aria-label="FSE Studio 進度同步 QR Code"
            >
              <rect width={matrixSize + 4} height={matrixSize + 4} fill="#FFFFFF" />
              {qrMatrix.map((row, r) =>
                row.map((dark, c) =>
                  dark ? (
                    <rect key={`${r}_${c}`} x={c + 2} y={r + 2} width={1} height={1} fill="#0B0F17" />
                  ) : null
                )
              )}
            </svg>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            playSnap();
            copyText(syncBundle.syncUrl, 'url');
          }}
          className="min-h-[38px] px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {copiedType === 'url' ? (
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Link2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          )}
          <span>複製同步連結</span>
        </button>
        <button
          type="button"
          onClick={() => {
            playSnap();
            copyText(syncBundle.fullCode, 'code');
          }}
          className="min-h-[38px] px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {copiedType === 'code' ? (
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          )}
          <span>複製完整同步碼</span>
        </button>
      </div>

      <div className="space-y-1.5 pt-1 border-t border-slate-800">
        <label className="text-[11px] font-bold text-slate-300 block">
          貼上同步連結或短碼立即匯入
        </label>
        <div className="flex gap-1.5">
          <input
            type="text"
            value={pasteValue}
            onChange={(e) => setPasteValue(e.target.value)}
            placeholder="貼上 FSE1:... 或 #sync= 連結"
            className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="button"
            disabled={!pasteValue.trim()}
            onClick={handleApplyPasted}
            className="px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-black inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>匯入</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg px-2.5 py-2 text-[11px] font-bold flex items-start gap-1.5 ${
            feedback.ok
              ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/60 border border-rose-500/40 text-rose-200'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-400" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
};
