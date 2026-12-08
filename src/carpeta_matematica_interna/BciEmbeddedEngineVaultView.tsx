/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  Download,
  Copy,
  Check,
  FileCode,
  Cpu,
  Terminal,
  FolderLock,
  Activity,
  HardDrive,
  Archive,
} from 'lucide-react';

import headerCodeRaw from './bci_c_engine/luct_bci_engine.h?raw';
import implCodeRaw from './bci_c_engine/luct_bci_engine.c?raw';
import mainCodeRaw from './bci_c_engine/main.c?raw';
import makefileRaw from './bci_c_engine/Makefile?raw';

import rbxCatalogoRaw from './roblox_luau_game/01_CatalogoCelulas_Module.luau?raw';
import rbxMundoServerRaw from './roblox_luau_game/02_MundoCiudadYBloques5Impactos_Server.luau?raw';
import rbxNpcsServerRaw from './roblox_luau_game/03_NPCsCognitivosCiudad_Server.luau?raw';
import rbxForjaServerRaw from './roblox_luau_game/04_Forja3DVolumetricaYSockets_Server.luau?raw';
import rbxClienteRaw from './roblox_luau_game/05_ControlJugador_ForjaGUI_Client.luau?raw';
import rbxLeemeRaw from './roblox_luau_game/LEEME_INSTRUCCIONES_ROBLOX.txt?raw';

import validacionImuPyRaw from './validacion_arquitectos_imu/eywa1412_validacion_imu.py?raw';
import validacionImuCRaw from './validacion_arquitectos_imu/eywa1412_validacion_imu.c?raw';
import validacionImuMdRaw from './validacion_arquitectos_imu/RESPUESTA_TECNICA_ARQUITECTO_FASE2.md?raw';

import boostCellHeaderRaw from './luct_boost_vfs/luct_boost_cell.h?raw';
import boostEngineRaw from './luct_boost_vfs/luct_boost_engine.c?raw';
import boostWinVfsRaw from './luct_boost_vfs/luct_win_vfs_bridge.c?raw';
import boostGuiRaw from './luct_boost_vfs/luct_boost_gui.c?raw';
import boostRcRaw from './luct_boost_vfs/luct_boost.rc?raw';
import boostMainRaw from './luct_boost_vfs/main.c?raw';
import boostMakefileRaw from './luct_boost_vfs/Makefile?raw';
import boostReadmeRaw from './luct_boost_vfs/README_EMPAQUETADO_WINDOWS.txt?raw';

import cel9CoreHeaderRaw from './luct_cellular_vault/luct_cell_core.h?raw';
import cel9CoreImplRaw from './luct_cellular_vault/luct_cell_core.c?raw';
import cel9CliRaw from './luct_cellular_vault/luct_celula9_cli.c?raw';
import cel9GuiRaw from './luct_cellular_vault/luct_celula9_gui.c?raw';
import cel9RcRaw from './luct_cellular_vault/luct_celula9.rc?raw';
import cel9MakefileRaw from './luct_cellular_vault/Makefile?raw';
import cel9ReadmeRaw from './luct_cellular_vault/README_WINDOWS_CELULA9.txt?raw';

import mwCoreHeaderRaw from './luct_adaptive_middleware/luct_mw_core.h?raw';
import mwCoreImplRaw from './luct_adaptive_middleware/luct_mw_core.c?raw';
import mwWinActuatorHRaw from './luct_adaptive_middleware/luct_win_actuator.h?raw';
import mwWinActuatorCRaw from './luct_adaptive_middleware/luct_win_actuator.c?raw';
import mwCliRaw from './luct_adaptive_middleware/luct_adaptive_cli.c?raw';
import mwGuiRaw from './luct_adaptive_middleware/luct_adaptive_gui.c?raw';
import mwRcRaw from './luct_adaptive_middleware/luct_adaptive.rc?raw';
import mwMakefileRaw from './luct_adaptive_middleware/Makefile?raw';
import mwReadmeRaw from './luct_adaptive_middleware/README_WINDOWS_LUCT.txt?raw';

export const PRIVATE_ARCHITECT_VALIDATION_FILES = {
  'eywa1412_validacion_imu.py': validacionImuPyRaw,
  'eywa1412_validacion_imu.c': validacionImuCRaw,
  'RESPUESTA_TECNICA_ARQUITECTO_FASE2.md': validacionImuMdRaw,
} as const;

export type ArchitectValidationFileKey = keyof typeof PRIVATE_ARCHITECT_VALIDATION_FILES;

export function downloadPrivateArchitectValidationFile(key: ArchitectValidationFileKey): void {
  const content = PRIVATE_ARCHITECT_VALIDATION_FILES[key];
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = key;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const BCI_C_FILES = {
  'luct_bci_engine.h': headerCodeRaw,
  'luct_bci_engine.c': implCodeRaw,
  'main.c': mainCodeRaw,
  'Makefile': makefileRaw,
} as const;

export type BciFileKey = keyof typeof BCI_C_FILES;

export const LUCT_BOOST_VFS_FILES = {
  'luct_boost_cell.h': boostCellHeaderRaw,
  'luct_boost_engine.c': boostEngineRaw,
  'luct_win_vfs_bridge.c': boostWinVfsRaw,
  'luct_boost_gui.c': boostGuiRaw,
  'luct_boost.rc': boostRcRaw,
  'main.c': boostMainRaw,
  'Makefile': boostMakefileRaw,
  'README_EMPAQUETADO_WINDOWS.txt': boostReadmeRaw,
} as const;

export type LuctBoostFileKey = keyof typeof LUCT_BOOST_VFS_FILES;

export const LUCT_CELULA9_FILES = {
  'luct_cell_core.h': cel9CoreHeaderRaw,
  'luct_cell_core.c': cel9CoreImplRaw,
  'luct_celula9_cli.c': cel9CliRaw,
  'luct_celula9_gui.c': cel9GuiRaw,
  'luct_celula9.rc': cel9RcRaw,
  'Makefile': cel9MakefileRaw,
  'README_WINDOWS_CELULA9.txt': cel9ReadmeRaw,
} as const;

export type LuctCelula9FileKey = keyof typeof LUCT_CELULA9_FILES;

export const LUCT_ADAPTIVE_MW_FILES = {
  'luct_mw_core.h': mwCoreHeaderRaw,
  'luct_mw_core.c': mwCoreImplRaw,
  'luct_win_actuator.h': mwWinActuatorHRaw,
  'luct_win_actuator.c': mwWinActuatorCRaw,
  'luct_adaptive_cli.c': mwCliRaw,
  'luct_adaptive_gui.c': mwGuiRaw,
  'luct_adaptive.rc': mwRcRaw,
  'Makefile': mwMakefileRaw,
  'README_WINDOWS_LUCT.txt': mwReadmeRaw,
} as const;

export type LuctAdaptiveMwFileKey = keyof typeof LUCT_ADAPTIVE_MW_FILES;

function escapeCdata(code: string): string {
  return code.replace(/\]\]>/g, ']]]]><![CDATA[>');
}

/**
 * Construye el archivo de lugar completo de Roblox Studio (.RBXLX)
 * con los 5 scripts Luau (Catálogo Celular, Mundo 3 Islas + Ciudad + Bloques 5 Impactos,
 * NPCs Cognitivos con Aggro, Forja 3D Volumétrica 3 Capas + 3 Sockets + DataStore, y Cliente GUI)
 * ya ubicados en sus servicios nativos para abrir y jugar directo con F5.
 */
export function buildCompleteRobloxPlaceRbxlx(): string {
  return `<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">
  <External>null</External>
  <External>nil</External>
  <Item class="Workspace" referent="RBX_WORKSPACE">
    <Properties>
      <string name="Name">Workspace</string>
      <double name="Gravity">196.2</double>
    </Properties>
    <Item class="SpawnLocation" referent="RBX_SPAWN_BASE_A">
      <Properties>
        <string name="Name">SpawnBaseA</string>
        <bool name="Anchored">true</bool>
        <CoordinateFrame name="CFrame">
          <X>-110</X><Y>13</Y><Z>0</Z>
          <R00>1</R00><R01>0</R01><R02>0</R02>
          <R10>0</R10><R11>1</R11><R12>0</R12>
          <R20>0</R20><R21>0</R21><R22>1</R22>
        </CoordinateFrame>
        <Vector3 name="size"><X>14</X><Y>1</Y><Z>14</Z></Vector3>
      </Properties>
    </Item>
  </Item>
  <Item class="ReplicatedStorage" referent="RBX_REP_STORAGE">
    <Properties>
      <string name="Name">ReplicatedStorage</string>
    </Properties>
    <Item class="ModuleScript" referent="RBX_MOD_CATALOGO">
      <Properties>
        <string name="Name">LUCT_CatalogoCelulas</string>
        <ProtectedString name="Source"><![CDATA[${escapeCdata(rbxCatalogoRaw)}]]></ProtectedString>
      </Properties>
    </Item>
  </Item>
  <Item class="ServerScriptService" referent="RBX_SSS">
    <Properties>
      <string name="Name">ServerScriptService</string>
    </Properties>
    <Item class="Script" referent="RBX_SRV_MUNDO">
      <Properties>
        <string name="Name">LUCT_MundoYSubdivisionServer</string>
        <ProtectedString name="Source"><![CDATA[${escapeCdata(rbxMundoServerRaw)}]]></ProtectedString>
      </Properties>
    </Item>
    <Item class="Script" referent="RBX_SRV_NPCS">
      <Properties>
        <string name="Name">LUCT_NPCsCognitivosServer</string>
        <ProtectedString name="Source"><![CDATA[${escapeCdata(rbxNpcsServerRaw)}]]></ProtectedString>
      </Properties>
    </Item>
    <Item class="Script" referent="RBX_SRV_FORJA">
      <Properties>
        <string name="Name">LUCT_Forja3DServer</string>
        <ProtectedString name="Source"><![CDATA[${escapeCdata(rbxForjaServerRaw)}]]></ProtectedString>
      </Properties>
    </Item>
  </Item>
  <Item class="StarterPlayer" referent="RBX_STARTER_PLAYER">
    <Properties>
      <string name="Name">StarterPlayer</string>
    </Properties>
    <Item class="StarterPlayerScripts" referent="RBX_STARTER_PLAYER_SCRIPTS">
      <Properties>
        <string name="Name">StarterPlayerScripts</string>
      </Properties>
      <Item class="LocalScript" referent="RBX_CLI_MAIN">
        <Properties>
          <string name="Name">LUCT_ClienteJuegoYForja</string>
          <ProtectedString name="Source"><![CDATA[${escapeCdata(rbxClienteRaw)}]]></ProtectedString>
        </Properties>
      </Item>
    </Item>
  </Item>
</roblox>`;
}

export const ROBLOX_GAME_FILES = {
  'LUCT_Juego_Completo_Ciudad_Forja3D_Tetris.rbxlx': buildCompleteRobloxPlaceRbxlx(),
  '01_CatalogoCelulas_Module.luau': rbxCatalogoRaw,
  '02_MundoCiudadYBloques5Impactos_Server.luau': rbxMundoServerRaw,
  '03_NPCsCognitivosCiudad_Server.luau': rbxNpcsServerRaw,
  '04_Forja3DVolumetricaYSockets_Server.luau': rbxForjaServerRaw,
  '05_ControlJugador_ForjaGUI_Client.luau': rbxClienteRaw,
  'LEEME_INSTRUCCIONES_ROBLOX.txt': rbxLeemeRaw,
} as const;

export type RobloxFileKey = keyof typeof ROBLOX_GAME_FILES;

export function downloadSingleRobloxFile(filename: RobloxFileKey) {
  const content = ROBLOX_GAME_FILES[filename];
  const mime = filename.endsWith('.rbxlx')
    ? 'application/xml;charset=utf-8'
    : 'text/plain;charset=utf-8';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadRobloxPlaceRbxlx() {
  downloadSingleRobloxFile('LUCT_Juego_Completo_Ciudad_Forja3D_Tetris.rbxlx');
}

export function downloadSingleBciFile(filename: BciFileKey) {
  const content = BCI_C_FILES[filename];
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Descarga los 4 ficheros físicos por separado de forma secuencial
 * (luct_bci_engine.h, luct_bci_engine.c, main.c, Makefile) sin concatenarlos.
 */
export function downloadSeparatedFilesSequentially() {
  const keys = Object.keys(BCI_C_FILES) as BciFileKey[];
  keys.forEach((fname, index) => {
    setTimeout(() => {
      downloadSingleBciFile(fname);
    }, index * 220);
  });
}

/**
 * Calcula el CRC-32 IEEE 802.3 en aritmética entera para el contenedor .ZIP estándar.
 */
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

function createAndDownloadZipFromMap(
  fileMap: Record<string, string>,
  zipDownloadName: string
) {
  const encoder = new TextEncoder();
  const entries = Object.keys(fileMap).map((name) => {
    const nameBytes = encoder.encode(name);
    const dataBytes = encoder.encode(fileMap[name]);
    const crc = computeCrc32(dataBytes);
    return { name, nameBytes, dataBytes, crc };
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
    cv.setUint16(4, 20, true);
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
    cv.setUint32(38, 0, true);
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

  const blob = new Blob([zipArchive.buffer], {
    type: 'application/zip',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipDownloadName;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadAllBciFilesBundle() {
  createAndDownloadZipFromMap(
    BCI_C_FILES as unknown as Record<string, string>,
    'luct_bci_firmware_mcu_separado.zip'
  );
}

export function downloadAllRobloxFilesBundle() {
  createAndDownloadZipFromMap(
    ROBLOX_GAME_FILES as unknown as Record<string, string>,
    'LUCT_Paquete_Juego_Roblox_Luau_y_RBXLX.zip'
  );
}

export function downloadSingleLuctBoostFile(filename: LuctBoostFileKey) {
  const content = LUCT_BOOST_VFS_FILES[filename];
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadAllLuctBoostBundle() {
  createAndDownloadZipFromMap(
    LUCT_BOOST_VFS_FILES as unknown as Record<string, string>,
    'luct_boost_vfs_windows_c99.zip'
  );
}

export function downloadSingleLuctCelula9File(filename: LuctCelula9FileKey) {
  const content = LUCT_CELULA9_FILES[filename];
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadAllLuctCelula9Bundle() {
  createAndDownloadZipFromMap(
    LUCT_CELULA9_FILES as unknown as Record<string, string>,
    'LUCT_Celula9_Automata_Windows_C99.zip'
  );
}

export function downloadSingleLuctAdaptiveFile(filename: LuctAdaptiveMwFileKey) {
  const content = LUCT_ADAPTIVE_MW_FILES[filename];
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadAllLuctAdaptiveBundle() {
  createAndDownloadZipFromMap(
    LUCT_ADAPTIVE_MW_FILES as unknown as Record<string, string>,
    'LUCT_Acelerador_Adaptativo_Windows_C99.zip'
  );
}

// Tablas ROM idénticas a luct_bci_engine.c (aritmética entera pura sin ramas)
const ROM_COLLAR_NEXT_STATE = [0, 3, 6, 2, 5, 1, 4] as const;
const ROM_CINTA_142857_BY_REM7 = [0, 1, 2, 4, 5, 7, 8] as const;
const ROM_DIV8_FRAC_MILLI = [0, 125, 250, 375, 500, 625, 750, 875] as const;
const ROM_REM8_RESONANT = [1, 1, 0, 1, 1, 1, 0, 1] as const;
const ROM_ROOT9_RESONANT = [0, 0, 0, 1, 0, 0, 1, 0, 0, 1] as const;
// Restos 0,1,3,5,7 -> ANCLADO; resto 4 -> MEDIA_POSICION; restos 2,6 -> TRANSICION
const ROM_ANCHOR_BY_REM8 = [
  'ANCLADO',
  'ANCLADO',
  'TRANSICION',
  'ANCLADO',
  'MEDIA_POSICION',
  'ANCLADO',
  'TRANSICION',
  'ANCLADO',
] as const;
const ROM_MOD6_TWIN_CLASS = ['NEUTRO', 'PRIMO_6K_MAS_1', 'NEUTRO', 'NEUTRO', 'NEUTRO', 'PRIMO_6K_MENOS_1'] as const;
const ROM_MOD6_STEP_X = [0, 0, 0, 0, 0, 1] as const;
const ROM_MOD6_STEP_Y = [0, 1, 0, 0, 0, 0] as const;
const ROM_ACTION_BY_COLLAR = ['DETENER', 'FLEXIONAR', 'FLEXIONAR', 'FLEXIONAR', 'ESTIRAR', 'ESTIRAR', 'ESTIRAR'] as const;
const ROM_DIR_SIGN_BY_COLLAR = [0, 1, 1, 1, -1, -1, -1] as const;

const LUCT_ANCHOR_82 = 82;
const LUCT_COMPLEMENT_44 = 44;
const LUCT_TORO_COOPER_126 = 126;

interface SimFrameRow {
  frameMs: number;
  channels: number[];
  peajeAcc: number;
  neutralPotential: number;
  quotientDiv8: number;
  fracMilliDiv8: number;
  rem8: number;
  rem7: number;
  collarState: number;
  cintaDigit: number;
  root9: number;
  hammingPopcnt: number;
  mod6Rem: number;
  mod6TwinClass: 'NEUTRO' | 'PRIMO_6K_MENOS_1' | 'PRIMO_6K_MAS_1';
  mod6StepX: number;
  mod6StepY: number;
  diagXAcc: number;
  diagYAcc: number;
  anchorStatus: 'ANCLADO' | 'MEDIA_POSICION' | 'TRANSICION' | 'RUIDO_DESCARTADO';
  motorAction: 'FLEXIONAR' | 'ESTIRAR' | 'DETENER';
  pwmUs: number;
  esp32DutyTicks: number;
  avrOcr1aTicks: number;
  rejectedInFrame: number;
}

// Banco de 12 tramas calibradas idéntico a main.c (1000 Hz)
const DEMO_EEG_FRAMES: number[][] = [
  [63, 63, 63, 63, 63, 63, 63, 63],
  [64, 80, 96, 104, 120, 136, 152, 208],
  [68, 68, 68, 68, 68, 68, 68, 68],
  [81, 89, 97, 113, 121, 121, 129, 137],
  [145, 153, 153, 169, 177, 185, 193, 209],
  [14, 28, 35, 49, 56, 70, 77, 91],
  [200, 216, 232, 240, 248, 256, 264, 272],
  [306, 306, 324, 333, 342, 351, 360, 342],
  [92, 100, 100, 100, 100, 100, 100, 108],
  [505, 505, 505, 505, 505, 505, 505, 505],
  [114, 114, 114, 114, 114, 114, 114, 114],
  [396, 396, 396, 396, 396, 396, 396, 396],
];

// Capa Masa/Energía: Densidad de Hamming SWAR O(1) sin ramas
function popcount32O1(val: number): number {
  let x = val >>> 0;
  x = x - ((x >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  x = (x + (x >>> 4)) & 0x0f0f0f0f;
  return (Math.imul(x, 0x01010101) >>> 24) & 0xff;
}

// Capa Orientación Espacial: Raíz digital ((n - 1) % 9) + 1 sin ramas
function digitalRoot9O1(val: number): number {
  const nz = val > 0 ? 1 : 0;
  return nz * (((val - nz) % 9) + 1);
}

function decodePhaseO1(signalPos: number) {
  const nz = signalPos > 0 ? 1 : 0;
  const rem8 = signalPos & 7;
  const rem7 = signalPos % 7;
  const mod6Rem = signalPos % 6;
  const root9 = digitalRoot9O1(signalPos);
  const hammingPopcnt = popcount32O1(signalPos);
  const quotientDiv8 = signalPos >> 3;
  const fracMilliDiv8 = ROM_DIV8_FRAC_MILLI[rem8];

  const isResonant =
    nz &
    (rem7 !== 0 ? 1 : 0) &
    (ROM_REM8_RESONANT[rem8] | ROM_ROOT9_RESONANT[root9]);

  const collarState = isResonant ? ROM_COLLAR_NEXT_STATE[rem7] : 0;
  const cintaDigit = isResonant ? ROM_CINTA_142857_BY_REM7[rem7] : 0;
  const anchorStatus: 'ANCLADO' | 'MEDIA_POSICION' | 'TRANSICION' | 'RUIDO_DESCARTADO' =
    isResonant ? ROM_ANCHOR_BY_REM8[rem8] : 'RUIDO_DESCARTADO';

  const mod6TwinClass = isResonant ? ROM_MOD6_TWIN_CLASS[mod6Rem] : 'NEUTRO';
  const mod6StepX = isResonant ? ROM_MOD6_STEP_X[mod6Rem] : 0;
  const mod6StepY = isResonant ? ROM_MOD6_STEP_Y[mod6Rem] : 0;

  return {
    quotientDiv8,
    fracMilliDiv8,
    rem8,
    rem7,
    mod6Rem,
    collarState,
    cintaDigit,
    root9,
    hammingPopcnt,
    mod6TwinClass,
    mod6StepX,
    mod6StepY,
    anchor82Ortho:
      (LUCT_ANCHOR_82 & LUCT_COMPLEMENT_44) === 0 &&
      (LUCT_ANCHOR_82 | LUCT_COMPLEMENT_44) === LUCT_TORO_COOPER_126 ? 1 : 0,
    anchorStatus,
  };
}

export const BciEmbeddedEngineVaultView: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<BciFileKey>('luct_bci_engine.h');
  const [selectedBoostFile, setSelectedBoostFile] = useState<LuctBoostFileKey>('luct_boost_cell.h');
  const [selectedMwFile, setSelectedMwFile] = useState<LuctAdaptiveMwFileKey>('luct_mw_core.h');
  const [selectedCel9File, setSelectedCel9File] = useState<LuctCelula9FileKey>('luct_cell_core.h');
  const [copiedFile, setCopiedFile] = useState<string | null>(null);
  const [customTestStep, setCustomTestStep] = useState<number>(1001);
  const [customChannelVal, setCustomChannelVal] = useState<number>(505);
  const [sramProfile, setSramProfile] = useState<'STD_8KB' | 'LOW_512B'>('STD_8KB');

  const handleCopy = (filename: BciFileKey) => {
    navigator.clipboard.writeText(BCI_C_FILES[filename]);
    setCopiedFile(filename);
    setTimeout(() => setCopiedFile(null), 2000);
  };

  const sramMetrics = useMemo(() => {
    const rings = sramProfile === 'STD_8KB' ? 16 : 4;
    const cellsPerRing = sramProfile === 'STD_8KB' ? 64 : 16;
    const cellBytes = 8;
    const totalCells = rings * cellsPerRing;
    const poolBytes = totalCells * cellBytes;
    const dmaBufferBytes = 8 * 2; // 8 canales uint16_t = 16 bytes
    return { rings, cellsPerRing, cellBytes, totalCells, poolBytes, dmaBufferBytes };
  }, [sramProfile]);

  // Ejecución determinista del banco de 12 tramas EEG a 1000 Hz (idéntica a main.c)
  const simulationRows = useMemo<SimFrameRow[]>(() => {
    let diagXAcc = 0;
    let diagYAcc = 0;

    return DEMO_EEG_FRAMES.map((channels, idx) => {
      const stepCount = idx + 1;
      const completedCycles = Math.floor(stepCount / 1001);
      const remainderSteps = stepCount % 1001;
      const peajeAcc =
        completedCycles * 3 + Math.floor((remainderSteps * 3) / 1001);

      let coherentSum = 0;
      let validCount = 0;
      let rejectedInFrame = 0;

      for (let ch = 0; ch < channels.length; ch++) {
        const projectedPos = channels[ch] + (peajeAcc & 7);
        const chDecode = decodePhaseO1(projectedPos);
        const ok = chDecode.anchorStatus !== 'RUIDO_DESCARTADO' ? 1 : 0;
        coherentSum += projectedPos * ok;
        validCount += ok;
        rejectedInFrame += 1 - ok;
        diagXAcc += chDecode.mod6StepX * ok;
        diagYAcc += chDecode.mod6StepY * ok;
      }

      const validMask = validCount > 0 ? 1 : 0;
      const denom = validCount + (1 - validMask);
      const netSignal = validMask * Math.floor(coherentSum / denom);
      const finalDecode = decodePhaseO1(netSignal);

      const isAnchored = finalDecode.anchorStatus === 'ANCLADO' ? 1 : 0;
      const activeMask = validMask & isAnchored;
      const effCollar = finalDecode.collarState * activeMask;

      const motorAction = ROM_ACTION_BY_COLLAR[effCollar];
      const dirSign = ROM_DIR_SIGN_BY_COLLAR[effCollar];
      const deltaUs = dirSign * finalDecode.root9 * 55 * activeMask;
      const pwmUs = 1500 + deltaUs;

      return {
        frameMs: stepCount,
        channels,
        peajeAcc,
        neutralPotential: netSignal,
        quotientDiv8: finalDecode.quotientDiv8,
        fracMilliDiv8: finalDecode.fracMilliDiv8,
        rem8: finalDecode.rem8,
        rem7: finalDecode.rem7,
        collarState: finalDecode.collarState,
        cintaDigit: finalDecode.cintaDigit,
        root9: finalDecode.root9,
        hammingPopcnt: finalDecode.hammingPopcnt,
        mod6Rem: finalDecode.mod6Rem,
        mod6TwinClass: finalDecode.mod6TwinClass,
        mod6StepX: finalDecode.mod6StepX,
        mod6StepY: finalDecode.mod6StepY,
        diagXAcc,
        diagYAcc,
        anchorStatus: finalDecode.anchorStatus,
        motorAction,
        pwmUs,
        esp32DutyTicks: Math.floor((pwmUs * 65536) / 20000),
        avrOcr1aTicks: pwmUs * 2,
        rejectedInFrame,
      };
    });
  }, []);

  const liveCustomProbe = useMemo(() => {
    const completedCycles = Math.floor(customTestStep / 1001);
    const remainderSteps = customTestStep % 1001;
    const peajeAcc =
      completedCycles * 3 + Math.floor((remainderSteps * 3) / 1001);
    const decode = decodePhaseO1(customChannelVal);
    return { peajeAcc, decode };
  }, [customTestStep, customChannelVal]);

  return (
    <div className="space-y-6">
      {/* ═══════════════════════════════════════════════════════════════════════════
          ÍNDICE CRONOLÓGICO RÁPIDO (MÁS NUEVO AL INICIO → MÁS VIEJO AL FINAL)
         ═══════════════════════════════════════════════════════════════════════════ */}
      <div className="rounded-2xl bg-slate-950/95 border border-amber-500/50 p-4 text-slate-100 shadow-lg font-mono flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="text-xs">
          <span className="text-amber-300 font-black uppercase">
            📂 Carpeta Personal · Orden Cronológico (Más Nuevo → Más Viejo)
          </span>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Todos tus paquetes descargables centralizados aquí arriba, sin tener que buscarlos por la página.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
          <a
            href="#sec-adaptive"
            className="px-2.5 py-1.5 rounded-lg bg-teal-500/25 border border-teal-400 text-teal-200 hover:bg-teal-500/35"
          >
            1. Más Nuevo: ⚡ LUCT Acelerador Adaptativo (1 Clic)
          </a>
          <a
            href="#sec-celula9"
            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400 text-emerald-200 hover:bg-emerald-500/30"
          >
            2. Anterior: 🧬 LUCT Célula 9 (C99)
          </a>
          <a
            href="#sec-boost"
            className="px-2.5 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400 text-sky-200 hover:bg-sky-500/30"
          >
            3. LUCT Boost VFS (WinFsp)
          </a>
          <a
            href="#sec-bci"
            className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400 text-amber-200 hover:bg-amber-500/30"
          >
            4. Motor BCI C99
          </a>
          <a
            href="#sec-nda"
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700"
          >
            5. Validación NDA
          </a>
          <a
            href="#sec-roblox"
            className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400 text-cyan-200 hover:bg-cyan-500/30"
          >
            6. Más Viejo: 🎮 Roblox (.RBXLX)
          </a>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════════
          1. MÁS NUEVO: LUCT ADAPTIVE MIDDLEWARE (1 CLIC · TELEMETRÍA · ANILLOS 4032 / 36288)
         ═══════════════════════════════════════════════════════════════════════════ */}
      <div id="sec-adaptive" className="rounded-2xl bg-slate-950 border-2 border-teal-400 p-6 text-slate-100 shadow-2xl space-y-4 font-mono">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/20 border border-teal-400 text-teal-300 text-xs font-bold">
              <Activity className="w-3.5 h-3.5" />
              <span>1. MÁS NUEVO · WINDOWS C99 DUAL-CHANNEL · 1 CLIC (SIN ELEGIR CARPETAS)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              ⚡ LUCT Acelerador Modular Adaptativo (Anillos 4032 / 36288 + Telemetría Real)
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              [Base decimal] Middleware en <strong>C99 puro</strong> (sin WinFsp ni discos virtuales) con detección automática de hardware (gama baja, media o alta; HDD vs SSD/NVMe) y de juego activo. Canal 1 indexa activos mediante células de <strong>9 bytes</strong> y paso coprimo <strong>+5</strong> en anillos <strong>4032</strong> (L1) y <strong>36288</strong> (L2); Canal 2 eleva prioridad CPU/E/S y precalienta caché RAM del kernel midiendo latencia real Antes/Después. Incluye botón único <code>ENCENDER LUCT</code>, <strong>registro ciego automático Pre / Encendido / Post</strong> con botón <code>Exportar Log .TXT</code> (cuadro comparativo global y por aplicación) y botón PayPal hacia <code>nelson4ntonio@gmail.com</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={downloadAllLuctAdaptiveBundle}
              className="px-4 py-3 rounded-xl bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-300 hover:to-emerald-300 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <Archive className="w-4 h-4" />
              <span>Descargar .ZIP LUCT Acelerador (9 Archivos)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-slate-800 text-xs">
          {(Object.keys(LUCT_ADAPTIVE_MW_FILES) as LuctAdaptiveMwFileKey[]).map((mKey) => (
            <div
              key={mKey}
              className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                selectedMwFile === mKey
                  ? 'bg-teal-950/60 border-teal-400'
                  : 'bg-slate-900 border-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedMwFile(mKey)}
                className="min-w-0 text-left cursor-pointer"
              >
                <div className="font-bold text-teal-300 hover:underline truncate">{mKey}</div>
                <div className="text-[10px] text-slate-400">
                  {LUCT_ADAPTIVE_MW_FILES[mKey].split('\n').length} líneas · Click para ver
                </div>
              </button>
              <button
                type="button"
                onClick={() => downloadSingleLuctAdaptiveFile(mKey)}
                className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Bajar</span>
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 bg-slate-950 border-b border-slate-800 text-xs">
            <span className="text-teal-300 font-bold">{selectedMwFile}</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(LUCT_ADAPTIVE_MW_FILES[selectedMwFile]);
                setCopiedFile(selectedMwFile);
                setTimeout(() => setCopiedFile(null), 2000);
              }}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {copiedFile === selectedMwFile ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar código</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-3.5 text-[11px] text-teal-100 overflow-x-auto max-h-[320px] leading-relaxed select-all">
            <code>{LUCT_ADAPTIVE_MW_FILES[selectedMwFile]}</code>
          </pre>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════════
          2. ANTERIOR: LUCT CÉLULA 9 — AUTÓMATA CELULAR BINARIO (SIN WINFSP)
         ═══════════════════════════════════════════════════════════════════════════ */}
      <div id="sec-celula9" className="rounded-2xl bg-slate-950 border-2 border-emerald-400 p-6 text-slate-100 shadow-2xl space-y-4 font-mono">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 text-xs font-bold">
              <Cpu className="w-3.5 h-3.5" />
              <span>2. ANTERIOR · WINDOWS / LINUX C99 · CERO DRIVERS NI WINFSP</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              🧬 LUCT Célula 9 — Autómata Celular de Bloques Binarios (3 Nodos + Célula 9)
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              [Base decimal] Une el kernel de <strong>9 bytes</strong> (reloj de periodo <strong>1792</strong>) con la biyección quiral <strong>ℤ₇*</strong> (<strong>64</strong> estados invertibles, conservación exacta <strong>T0</strong>) y empaquetado <strong>3 bytes ↔ 4 paquetes de 6 canales</strong> en contenedor <code>.luct9</code>. Compila en Windows con un solo <code>make</code> hacia <code>LUCT_Celula9.exe</code> (GUI con hilo separado y Puente Named Pipe) y <code>luct_celula9_cli.exe</code> sin dependencias externas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={downloadAllLuctCelula9Bundle}
              className="px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <Archive className="w-4 h-4" />
              <span>Descargar .ZIP LUCT Célula 9 (7 Archivos)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-slate-800 text-xs">
          {(Object.keys(LUCT_CELULA9_FILES) as LuctCelula9FileKey[]).map((cKey) => (
            <div
              key={cKey}
              className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                selectedCel9File === cKey
                  ? 'bg-emerald-950/60 border-emerald-400'
                  : 'bg-slate-900 border-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedCel9File(cKey)}
                className="min-w-0 text-left cursor-pointer"
              >
                <div className="font-bold text-emerald-300 hover:underline truncate">{cKey}</div>
                <div className="text-[10px] text-slate-400">
                  {LUCT_CELULA9_FILES[cKey].split('\n').length} líneas · Click para ver
                </div>
              </button>
              <button
                type="button"
                onClick={() => downloadSingleLuctCelula9File(cKey)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Bajar</span>
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 bg-slate-950 border-b border-slate-800 text-xs">
            <span className="text-emerald-300 font-bold">{selectedCel9File}</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(LUCT_CELULA9_FILES[selectedCel9File]);
                setCopiedFile(selectedCel9File);
                setTimeout(() => setCopiedFile(null), 2000);
              }}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {copiedFile === selectedCel9File ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar código</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-3.5 text-[11px] text-emerald-100 overflow-x-auto max-h-[320px] leading-relaxed select-all">
            <code>{LUCT_CELULA9_FILES[selectedCel9File]}</code>
          </pre>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════════
          2. ANTERIOR: LUCT BOOST VFS (INFORME B + OPCIÓN A + WIN32 GUI & TRAY)
         ═══════════════════════════════════════════════════════════════════════════ */}
      <div id="sec-boost" className="rounded-2xl bg-slate-950 border-2 border-sky-400 p-6 text-slate-100 shadow-2xl space-y-4 font-mono">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400 text-sky-300 text-xs font-bold">
              <HardDrive className="w-3.5 h-3.5" />
              <span>2. ANTERIOR · WINDOWS / C99 · OPCION A (1024 SRWLOCK + WIN32 GUI)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              ⚡ LUCT Boost VFS — Opción A + Win32 GUI &amp; System Tray (8 Archivos Listos para Compilar &lt; 500 KB)
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              [Base decimal] Incluye el núcleo celular de <strong>9 bytes</strong>, superpáginas de <strong>1 MiB</strong>, <strong>1024</strong> franjas <code>SRWLOCK</code>, cobertura <code>WinFsp</code> completa y el panel nativo <strong>Win32 GUI</strong> oscuro (<code>luct_boost_gui.c</code> + <code>luct_boost.rc</code>) con bandeja del sistema (<strong>0.0%</strong> CPU al ocultar), temporizador de <strong>500 ms</strong>, barra de bypass %, ahorro en MB y botón PayPal hacia <code>nelson4ntonio@gmail.com</code>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={downloadAllLuctBoostBundle}
              className="px-4 py-3 rounded-xl bg-gradient-to-r from-sky-400 to-cyan-400 hover:from-sky-300 hover:to-cyan-300 text-slate-950 font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg cursor-pointer"
            >
              <Archive className="w-4 h-4" />
              <span>Descargar .ZIP LUCT Boost (8 Archivos)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-slate-800 text-xs">
          {(Object.keys(LUCT_BOOST_VFS_FILES) as LuctBoostFileKey[]).map((bKey) => (
            <div
              key={bKey}
              className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                selectedBoostFile === bKey
                  ? 'bg-sky-950/60 border-sky-400'
                  : 'bg-slate-900 border-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedBoostFile(bKey)}
                className="min-w-0 text-left cursor-pointer"
              >
                <div className="font-bold text-sky-300 hover:underline truncate">{bKey}</div>
                <div className="text-[10px] text-slate-400">
                  {LUCT_BOOST_VFS_FILES[bKey].split('\n').length} líneas · Click para ver
                </div>
              </button>
              <button
                type="button"
                onClick={() => downloadSingleLuctBoostFile(bKey)}
                className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Bajar</span>
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 bg-slate-950 border-b border-slate-800 text-xs">
            <span className="text-sky-300 font-bold">{selectedBoostFile}</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(LUCT_BOOST_VFS_FILES[selectedBoostFile]);
                setCopiedFile(selectedBoostFile);
                setTimeout(() => setCopiedFile(null), 2000);
              }}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {copiedFile === selectedBoostFile ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar código</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-3.5 text-[11px] text-sky-100 overflow-x-auto max-h-[320px] leading-relaxed select-all">
            <code>{LUCT_BOOST_VFS_FILES[selectedBoostFile]}</code>
          </pre>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════════
          2. RECIENTE: MOTOR BCI O(1) EN C99 SIN RAMAS + VISOR + SIMULADOR DMA
         ═══════════════════════════════════════════════════════════════════════════ */}
      <div id="sec-bci" className="rounded-2xl bg-slate-950 border-2 border-amber-500/80 p-6 text-slate-100 shadow-2xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-300 text-xs font-mono font-bold">
              <FolderLock className="w-3.5 h-3.5" />
              <span>2. RECIENTE · MOTOR BCI C99 SIN RAMAS · nelson4ntonio@gmail.com</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black font-mono text-white tracking-tight">
              M0. 🧠 Motor BCI O(1) en C99 Sin Ramas (STM32 / ESP32 / Nordic / AVR)
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 font-mono">
              4 Ficheros Físicos Separados · C99 Puro sin if/else ni floats · Capas Popcount + raiz9 + Acople mod 6 (6k ± 1) · Ancla 82 &amp; 44 = 0 · sizeof(LUCT_RingCell) = 8 Bytes Exactos
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={downloadAllBciFilesBundle}
              className="px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-mono font-black text-xs flex items-center gap-2 shadow-lg cursor-pointer"
              title="Descarga un archivo .ZIP estándar con los 4 ficheros físicos separados listos para abrir en STM32CubeIDE, ESP-IDF o PlatformIO"
            >
              <Archive className="w-4 h-4" />
              <span>Descargar .ZIP (4 Ficheros Separados)</span>
            </button>

            <button
              onClick={downloadSeparatedFilesSequentially}
              className="px-3.5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-black text-xs flex items-center gap-2 shadow-lg cursor-pointer"
              title="Descarga directamente luct_bci_engine.h, luct_bci_engine.c, main.c y Makefile como 4 archivos independientes"
            >
              <Download className="w-4 h-4" />
              <span>Descargar 4 Archivos Sueltos (.h / .c / main.c / Makefile)</span>
            </button>
          </div>
        </div>

        {/* AUDITORÍA DE HARDWARE REAL: SRAM POOL (8 KB vs 512 B) + PERIFÉRICOS ADC/PWM */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5 pt-5 border-t border-slate-800 font-mono text-xs">
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-amber-300 font-bold flex items-center gap-1.5">
                <HardDrive className="w-4 h-4" />
                1. Huella Exacta en SRAM
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setSramProfile('STD_8KB')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    sramProfile === 'STD_8KB'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  STM32/ESP32 (8 KB)
                </button>
                <button
                  onClick={() => setSramProfile('LOW_512B')}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    sramProfile === 'LOW_512B'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  ATmega328P (512 B)
                </button>
              </div>
            </div>
            <div className="text-slate-200 font-bold">
              g_ring_memory_pool[{sramMetrics.rings}][{sramMetrics.cellsPerRing}] = {sramMetrics.totalCells} × {sramMetrics.cellBytes} B ={' '}
              <span className="text-emerald-400">{sramMetrics.poolBytes} bytes</span>
            </div>
            <div className="text-[11px] text-slate-400">
              sizeof(LUCT_RingCell) = 8 bytes (verificado por static assert) + Buffer DMA ADC = {sramMetrics.dmaBufferBytes} bytes.
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-1.5">
            <div className="text-cyan-300 font-bold flex items-center gap-1.5">
              <Cpu className="w-4 h-4" />
              2. Enlace Directo Buffer DMA ADC
            </div>
            <div className="text-slate-200 font-bold">
              volatile uint16_t g_adc_dma_buffer[8]
            </div>
            <div className="text-[11px] text-slate-400">
              Alineado a 4 bytes (__attribute__((aligned(4)))). La ISR LUCT_HAL_OnAdcDmaCompleteISR() inyecta el buffer DMA directamente en LUCT_ProcessEEGStream().
            </div>
          </div>

          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3.5 space-y-1.5">
            <div className="text-emerald-300 font-bold flex items-center gap-1.5">
              <Activity className="w-4 h-4" />
              3. Disparo Hardware PWM (&lt; 4 ms)
            </div>
            <div className="text-slate-200 font-bold">
              LUCT_HAL_WriteActuatorPWM(cmd.pulse_width_us)
            </div>
            <div className="text-[11px] text-slate-400">
              STM32: <code className="text-amber-300">TIM1-&gt;CCR1 = us</code> · ESP32: <code className="text-cyan-300">ledcWrite</code> · Nordic: <code className="text-emerald-300">NRF_PWM0</code> · AVR: <code className="text-fuchsia-300">OCR1A = us &lt;&lt; 1</code>.
            </div>
          </div>
        </div>

        {/* BOTONES DE DESCARGA INDIVIDUAL DE LOS 4 FICHEROS SEPARADOS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4 pt-4 border-t border-slate-800">
          {(Object.keys(BCI_C_FILES) as BciFileKey[]).map((fname) => (
            <div
              key={fname}
              className={`rounded-xl p-3 border font-mono flex flex-col justify-between gap-2 transition-all ${
                selectedFile === fname
                  ? 'bg-amber-950/50 border-amber-400 text-white'
                  : 'bg-slate-900/90 border-slate-800 text-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => setSelectedFile(fname)}
                  className="text-xs font-bold text-amber-300 hover:underline flex items-center gap-1.5 cursor-pointer truncate"
                >
                  <FileCode className="w-4 h-4 shrink-0" />
                  <span className="truncate">{fname}</span>
                </button>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                  {BCI_C_FILES[fname].split('\n').length} líneas
                </span>
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  onClick={() => downloadSingleBciFile(fname)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar {fname}</span>
                </button>
                <button
                  onClick={() => handleCopy(fname)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                  title="Copiar código al portapapeles"
                >
                  {copiedFile === fname ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* VISOR DEL CÓDIGO FUENTE C/C++ ESTRICTO */}
      <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-900 border-b border-slate-800 font-mono text-xs">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-cyan-400" />
            <span className="text-white font-bold">
              Fichero físico independiente: {selectedFile}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleCopy(selectedFile)}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              {copiedFile === selectedFile ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar {selectedFile}</span>
                </>
              )}
            </button>
            <button
              onClick={() => downloadSingleBciFile(selectedFile)}
              className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar {selectedFile}</span>
            </button>
          </div>
        </div>
        <pre className="p-4 text-xs font-mono text-cyan-100 overflow-x-auto max-h-[540px] leading-relaxed select-all">
          <code>{BCI_C_FILES[selectedFile]}</code>
        </pre>
      </div>

      {/* SIMULADOR ARITMÉTICO EN VIVO DE main.c (DMA ADC -> PWM CCR1 / LEDC / OCR1A) */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4 font-mono">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Activity className="w-5 h-5 text-cyan-600" />
              <span>Trazado de Periféricos Hardware: Buffer DMA ADC (8 Canales @ 1000 Hz) → Registro PWM</span>
            </h2>
            <p className="text-xs text-slate-600">
              Verifica el valor escrito en TIM1-&gt;CCR1 (STM32), ledcWrite (ESP32) y OCR1A (ATmega328P) en cada interrupción DMA de 1 ms.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs bg-slate-100 px-3 py-2 rounded-xl border border-slate-200">
            <div>
              <span className="text-slate-500">Muestra ADC: </span>
              <input
                type="number"
                value={customChannelVal}
                onChange={(e) => setCustomChannelVal(Math.max(0, parseInt(e.target.value || '0', 10)))}
                className="w-20 px-2 py-0.5 rounded bg-white border border-slate-300 font-bold text-slate-900"
              />
            </div>
            <div>
              <span className="text-slate-500">Paso (Peaje 3/1001): </span>
              <input
                type="number"
                value={customTestStep}
                onChange={(e) => setCustomTestStep(Math.max(0, parseInt(e.target.value || '0', 10)))}
                className="w-20 px-2 py-0.5 rounded bg-white border border-slate-300 font-bold text-slate-900"
              />
            </div>
          </div>
        </div>

        {/* RESULTADO DE LA SONDA ARITMÉTICA INSTANTÁNEA */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs bg-slate-900 text-slate-100 p-3.5 rounded-xl">
          <div>
            <div className="text-[10px] text-slate-400">Lectora de Formas (÷8)</div>
            <div className="font-bold text-cyan-300">
              {liveCustomProbe.decode.quotientDiv8}.
              {String(liveCustomProbe.decode.fracMilliDiv8).padStart(3, '0')} (rem8={liveCustomProbe.decode.rem8})
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Lectora de Fase (mod 7)</div>
            <div className="font-bold text-amber-300">
              r={liveCustomProbe.decode.rem7} → E={liveCustomProbe.decode.collarState} (d={liveCustomProbe.decode.cintaDigit})
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Espacio (raiz9) / Masa (Pop)</div>
            <div className="font-bold text-emerald-300">
              r9={liveCustomProbe.decode.root9} · Pop={liveCustomProbe.decode.hammingPopcnt} bits
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Acople mod 6 (6k ± 1)</div>
            <div className="font-bold text-sky-300">
              m6={liveCustomProbe.decode.mod6Rem} → ({liveCustomProbe.decode.mod6StepX}X,{liveCustomProbe.decode.mod6StepY}Y)
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Estado / Ancla 82</div>
            <div className="font-bold text-white">
              {liveCustomProbe.decode.anchorStatus} (82&amp;44=0)
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">Peaje Frontera (3/1001)</div>
            <div className="font-bold text-fuchsia-300">
              Paso {customTestStep} → +{liveCustomProbe.peajeAcc} u
            </div>
          </div>
        </div>

        {/* TABLA DE LAS 12 TRAMAS DE main.c CON REGISTROS HARDWARE PWM */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b-2 border-slate-200 bg-slate-50 text-slate-700">
                <th className="py-2 px-2">ISR DMA</th>
                <th className="py-2 px-2">N0 (Prom)</th>
                <th className="py-2 px-2">Lectora ÷8</th>
                <th className="py-2 px-2">mod 7 → Collar</th>
                <th className="py-2 px-2">r9 | Pop</th>
                <th className="py-2 px-2">mod 6 (X,Y)</th>
                <th className="py-2 px-2">Estado Posicional</th>
                <th className="py-2 px-2">STM32 TIM1-&gt;CCR1</th>
                <th className="py-2 px-2">ESP32 LEDC</th>
                <th className="py-2 px-2">AVR OCR1A</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {simulationRows.map((row) => (
                <tr key={row.frameMs} className="hover:bg-slate-50">
                  <td className="py-2 px-2 font-bold text-slate-900">{row.frameMs} ms</td>
                  <td className="py-2 px-2">
                    {row.anchorStatus === 'RUIDO_DESCARTADO' ? (
                      <span className="text-rose-600 font-bold">0 (RUIDO)</span>
                    ) : (
                      <span className="font-bold text-slate-800">{row.neutralPotential}</span>
                    )}
                  </td>
                  <td className="py-2 px-2 text-cyan-800 font-bold">
                    {row.anchorStatus === 'RUIDO_DESCARTADO'
                      ? '0.000'
                      : `${row.quotientDiv8}.${String(row.fracMilliDiv8).padStart(3, '0')}`}
                  </td>
                  <td className="py-2 px-2 text-amber-800 font-semibold">
                    {row.anchorStatus === 'RUIDO_DESCARTADO'
                      ? 'r=0 → E=0'
                      : `r=${row.rem7} → E=${row.collarState} (d=${row.cintaDigit})`}
                  </td>
                  <td className="py-2 px-2 font-bold text-emerald-700">
                    r9={row.root9} · P={row.hammingPopcnt}
                  </td>
                  <td className="py-2 px-2 font-semibold text-sky-800">
                    m6={row.mod6Rem} ({row.mod6StepX},{row.mod6StepY})
                  </td>
                  <td className="py-2 px-2">
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                        row.anchorStatus === 'ANCLADO'
                          ? 'bg-emerald-100 text-emerald-900'
                          : row.anchorStatus === 'MEDIA_POSICION'
                          ? 'bg-amber-100 text-amber-900'
                          : row.anchorStatus === 'RUIDO_DESCARTADO'
                          ? 'bg-rose-100 text-rose-900'
                          : 'bg-slate-100 text-slate-800'
                      }`}
                    >
                      {row.anchorStatus}
                    </span>
                  </td>
                  <td className="py-2 px-2 font-bold text-cyan-800">
                    {row.motorAction} ({row.pwmUs} us)
                  </td>
                  <td className="py-2 px-2 font-mono text-indigo-800">
                    {row.esp32DutyTicks} ticks
                  </td>
                  <td className="py-2 px-2 font-mono text-fuchsia-800">
                    {row.avrOcr1aTicks} ticks
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════════
          3. ANTERIOR: BÓVEDA PRIVADA DE VALIDACIÓN POSTERIOR PARA ARQUITECTOS (FASE 2 - NDA)
         ═══════════════════════════════════════════════════════════════════════════ */}
      <div id="sec-nda" className="rounded-2xl bg-slate-950 border-2 border-emerald-400 p-6 text-slate-100 shadow-2xl space-y-4 font-mono">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 text-xs font-bold">
              <FolderLock className="w-3.5 h-3.5" />
              <span>3. ANTERIOR · VALIDACIÓN POSTERIOR NDA · EYWA 1412 — PROYECTO LUCT</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              🔒 Archivos Privados de Validación para Arquitectos (Extracción Posicional Real sin B=8−A + Caso Sensor IMU → ESC PWM)
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              [Base decimal] Estos 3 archivos están guardados exclusivamente dentro de <code>src/carpeta_matematica_interna/validacion_arquitectos_imu/</code> y <strong>NO aparecen en la página pública</strong>. En la página pública solo se muestra el Dossier comercial; aquí tienes los scripts con la división estructural real (<code>Q = ⌊(n × 10⁸) ÷ 1011⌋</code> y <code>10,001,001</code>), la prueba de falsabilidad (<code>K = 1012</code>) y la traza completa desde un sensor IMU (MPU-6050) hasta los pulsos PWM de los motores ESC para entregarlos en la validación posterior bajo NDA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadPrivateArchitectValidationFile('eywa1412_validacion_imu.py')}
              className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <Download className="w-4 h-4" />
              <span>🐍 Descargar Validación (.PY)</span>
            </button>
            <button
              type="button"
              onClick={() => downloadPrivateArchitectValidationFile('eywa1412_validacion_imu.c')}
              className="px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <Download className="w-4 h-4" />
              <span>⚙️ Descargar Validación (.C99)</span>
            </button>
            <button
              type="button"
              onClick={() => downloadPrivateArchitectValidationFile('RESPUESTA_TECNICA_ARQUITECTO_FASE2.md')}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <Download className="w-4 h-4" />
              <span>📄 Respuesta al Arquitecto (.MD)</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-800 text-xs">
          {(Object.keys(PRIVATE_ARCHITECT_VALIDATION_FILES) as ArchitectValidationFileKey[]).map((fKey) => (
            <div
              key={fKey}
              className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="font-bold text-emerald-300 truncate">{fKey}</div>
                <div className="text-[10px] text-slate-400">
                  {PRIVATE_ARCHITECT_VALIDATION_FILES[fKey].split('\n').length} líneas · Privado
                </div>
              </div>
              <button
                type="button"
                onClick={() => downloadPrivateArchitectValidationFile(fKey)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Bajar</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════════
          4. MÁS ANTIGUO: BÓVEDA DE ARCHIVOS DEL JUEGO DE ROBLOX (.RBXLX + 5 .LUAU)
         ═══════════════════════════════════════════════════════════════════════════ */}
      <div id="sec-roblox" className="rounded-2xl bg-gradient-to-r from-slate-950 via-[#071527] to-slate-950 border-2 border-cyan-400 p-6 text-slate-100 shadow-2xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400 text-cyan-300 text-xs font-mono font-bold">
              <FolderLock className="w-3.5 h-3.5" />
              <span>4. MÁS ANTIGUO · ROBLOX STUDIO · nelson4ntonio@gmail.com</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black font-mono text-white tracking-tight">
              🎮 Paquete de Archivos Luau &amp; Mundo Completo (.RBXLX): Ciudad Celular, Forja 3D Volumétrica y Disparo Tetris
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 font-mono leading-relaxed">
              Incluye el archivo <strong><code>LUCT_Juego_Completo_Ciudad_Forja3D_Tetris.rbxlx</code></strong> (para hacer doble clic, abrir directo en Roblox Studio y presionar Play <code>F5</code>) y los <strong>5 ficheros <code>.luau</code> separados</strong> con: 1) Bloques que al 1° impacto se subdividen en 4 sub-cubos y del 2° al 5° impacto se moldean o destruyen, 2) Proyectiles visibles tipo Tetris en vuelo, 3) Forja 3D píxel por píxel en 3 capas de volumen + 3 Sockets de Poder (Crítico 2x1, Dash -35%, Sombra +45%) + Persistencia <code>DataStoreService</code>, y 4) Ciudad Central con NPCs Cognitivos (<code>mod 7</code> y <em>Aggro</em>).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={downloadRobloxPlaceRbxlx}
              className="px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 font-mono font-black text-xs sm:text-sm flex items-center gap-2 shadow-[0_0_20px_rgba(16,185,129,0.45)] cursor-pointer"
              title="Descarga el mundo completo .RBXLX listo para abrir en Roblox Studio y pulsar Play (F5)"
            >
              <Download className="w-4 h-4" />
              <span>1. Descargar Mundo Completo (.RBXLX — Abrir y Jugar)</span>
            </button>

            <button
              type="button"
              onClick={downloadAllRobloxFilesBundle}
              className="px-4 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg cursor-pointer"
              title="Descarga un archivo .ZIP con el .RBXLX más los 5 archivos .LUAU separados y el LEEME.txt"
            >
              <Archive className="w-4 h-4" />
              <span>2. Descargar .ZIP (5 Archivos .LUAU + .RBXLX)</span>
            </button>
          </div>
        </div>

        {/* Lista de los 7 archivos físicos de Roblox para descarga individual */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-3 border-t border-slate-800 font-mono">
          {(Object.keys(ROBLOX_GAME_FILES) as RobloxFileKey[]).map((rName) => (
            <div
              key={rName}
              className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-cyan-300 truncate" title={rName}>
                  {rName}
                </div>
                <div className="text-[10px] text-slate-400">
                  {ROBLOX_GAME_FILES[rName].split('\n').length} líneas
                </div>
              </div>
              <button
                type="button"
                onClick={() => downloadSingleRobloxFile(rName)}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descargar</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
