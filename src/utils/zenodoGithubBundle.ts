/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Empaquetador ZIP estándar (CRC-32 IEEE 802.3) para descarga directa del
 * núcleo único LUCT C99 (/luct-c99, 12 archivos limpios, 3 fuentes C99, 0 CSV)
 * listo para GitHub y Zenodo.
 */

import luctAutomataHRaw from '../../luct-c99/luct_automata.h?raw';
import luctAutomataCRaw from '../../luct-c99/luct_automata.c?raw';
import luctAuditCRaw from '../../luct-c99/luct_audit.c?raw';
import testAdversarialCRaw from '../../luct-c99/test_adversarial.c?raw';
import makefileRaw from '../../luct-c99/Makefile?raw';
import reproducirShRaw from '../../luct-c99/reproducir.sh?raw';
import readmeRaw from '../../luct-c99/README.md?raw';
import informeAuditoriaRaw from '../../luct-c99/INFORME_AUDITORIA.md?raw';
import licenseRaw from '../../luct-c99/LICENSE?raw';
import citationCffRaw from '../../luct-c99/CITATION.cff?raw';
import zenodoJsonRaw from '../../luct-c99/.zenodo.json?raw';
import ciYmlRaw from '../../luct-c99/.github/workflows/c99-audit.yml?raw';
import sha256SumsRaw from '../../luct-c99/SHA256SUMS.txt?raw';

export const GITHUB_ZENODO_BUNDLE_FILES: Readonly<Record<string, string>> = {
  'luct-c99/luct_automata.h': luctAutomataHRaw,
  'luct-c99/luct_automata.c': luctAutomataCRaw,
  'luct-c99/luct_audit.c': luctAuditCRaw,
  'luct-c99/test_adversarial.c': testAdversarialCRaw,
  'luct-c99/Makefile': makefileRaw,
  'luct-c99/reproducir.sh': reproducirShRaw,
  'luct-c99/README.md': readmeRaw,
  'luct-c99/INFORME_AUDITORIA.md': informeAuditoriaRaw,
  'luct-c99/LICENSE': licenseRaw,
  'luct-c99/CITATION.cff': citationCffRaw,
  'luct-c99/.zenodo.json': zenodoJsonRaw,
  'luct-c99/.github/workflows/c99-audit.yml': ciYmlRaw,
  'luct-c99/SHA256SUMS.txt': sha256SumsRaw,
};

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadTextArtifact(
  filename: string,
  content: string,
  mime = 'text/plain;charset=utf-8'
): void {
  triggerBlobDownload(new Blob([content], { type: mime }), filename);
}

export function downloadComparativeAuditReportMd(): void {
  downloadTextArtifact(
    'INFORME_AUDITORIA.md',
    informeAuditoriaRaw,
    'text/markdown;charset=utf-8'
  );
}

export function downloadUnifiedAutomataH(): void {
  downloadTextArtifact('luct_automata.h', luctAutomataHRaw);
}

export function downloadUnifiedAutomataC(): void {
  downloadTextArtifact('luct_automata.c', luctAutomataCRaw);
}

export function downloadGithubZenodoReleaseZip(): void {
  const encoder = new TextEncoder();
  const entries = Object.keys(GITHUB_ZENODO_BUNDLE_FILES).map((name) => {
    const nameBytes = encoder.encode(name);
    const dataBytes = encoder.encode(GITHUB_ZENODO_BUNDLE_FILES[name]);
    const crc = computeCrc32(dataBytes);
    const isExec = name.endsWith('.sh');
    return { nameBytes, dataBytes, crc, isExec };
  });

  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const localHeader = new Uint8Array(30 + entry.nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, entry.crc, true);
    lv.setUint32(18, entry.dataBytes.length, true);
    lv.setUint32(22, entry.dataBytes.length, true);
    lv.setUint16(26, entry.nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(entry.nameBytes, 30);

    localParts.push(localHeader, entry.dataBytes);

    const centralHeader = new Uint8Array(46 + entry.nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, (3 << 8) | 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, entry.crc, true);
    cv.setUint32(20, entry.dataBytes.length, true);
    cv.setUint32(24, entry.dataBytes.length, true);
    cv.setUint16(28, entry.nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    const mode = entry.isExec ? 0o100755 : 0o100644;
    cv.setUint32(38, (mode << 16) >>> 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(entry.nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + entry.dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, arr) => acc + arr.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalZipBytes = offset + centralSize + eocd.length;
  const zipArchive = new Uint8Array(totalZipBytes);
  let cursor = 0;
  for (const part of localParts) {
    zipArchive.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    zipArchive.set(part, cursor);
    cursor += part.length;
  }
  zipArchive.set(eocd, cursor);

  triggerBlobDownload(
    new Blob([zipArchive.buffer], { type: 'application/zip' }),
    'luct-c99-github-zenodo-v1.0.0.zip'
  );
}
