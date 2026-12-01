/**
 * pcapng reader for the files Windows' pktmon writes (`pktmon etl2pcap` always
 * produces pcapng). The whole converted segment is in memory, so this is a
 * one-shot parser rather than a stream.
 *
 * Supported blocks: Section Header (SHB), Interface Description (IDB),
 * Enhanced Packet (EPB), Simple Packet (SPB) and the obsolete Packet Block.
 * Everything else (statistics, name resolution, custom blocks) is skipped.
 */

import type { PcapPacket } from './pcapStream.js'

export interface PcapngPacket extends PcapPacket {
  /** Link-layer type of the interface the packet was captured on. */
  linkType: number
  /** Index of the interface within its section. */
  interfaceId: number
}

export interface PcapngResult {
  packets: PcapngPacket[]
  /** Set when the file is truncated or malformed; packets before it are kept. */
  error: string | null
}

interface InterfaceInfo {
  linkType: number
  snapLength: number
  /** Timestamp units per second (10^6 unless if_tsresol says otherwise). */
  unitsPerSecond: number
}

const SHB = 0x0a0d0d0a
const IDB = 0x00000001
const OBSOLETE_PB = 0x00000002
const SPB = 0x00000003
const EPB = 0x00000006
const BYTE_ORDER_MAGIC = 0x1a2b3c4d
const MAX_PACKET_BYTES = 262144

export function isPcapng(data: Uint8Array): boolean {
  return data.length >= 4 && data[0] === 0x0a && data[1] === 0x0d && data[2] === 0x0d && data[3] === 0x0a
}

function tsResolution(view: DataView, start: number, end: number, le: boolean): number {
  // Options: code(2) length(2) value padded to 32 bits; code 0 ends the list.
  let off = start
  while (off + 4 <= end) {
    const code = view.getUint16(off, le)
    const len = view.getUint16(off + 2, le)
    if (code === 0) break
    if (code === 9 && len >= 1 && off + 5 <= end) {
      const raw = view.getUint8(off + 4)
      const exp = raw & 0x7f
      // MSB set: negative power of two; otherwise negative power of ten.
      const units = raw & 0x80 ? 2 ** exp : 10 ** exp
      return Number.isFinite(units) && units > 0 ? units : 1e6
    }
    off += 4 + Math.ceil(len / 4) * 4
  }
  return 1e6
}

function toMillis(high: number, low: number, unitsPerSecond: number): number {
  return ((high * 4294967296 + low) / unitsPerSecond) * 1000
}

export function parsePcapng(data: Uint8Array): PcapngResult {
  const packets: PcapngPacket[] = []
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  let le = true
  let interfaces: InterfaceInfo[] = []
  let off = 0
  let sawHeader = false

  while (off + 12 <= data.length) {
    let type = view.getUint32(off, le)

    if (view.getUint32(off, false) === SHB) {
      // A new section may switch byte order; read it from the magic.
      const magic = view.getUint32(off + 8, true)
      if (magic === BYTE_ORDER_MAGIC) le = true
      else if (view.getUint32(off + 8, false) === BYTE_ORDER_MAGIC) le = false
      else return { packets, error: 'pcapng section header has an unknown byte-order magic.' }
      type = SHB
      interfaces = []
      sawHeader = true
    } else if (!sawHeader) {
      return { packets, error: 'Not a pcapng file (missing section header).' }
    }

    const length = view.getUint32(off + 4, le)
    if (length < 12 || length % 4 !== 0 || off + length > data.length) {
      return { packets, error: `Truncated or malformed pcapng block at offset ${off}.` }
    }
    const end = off + length - 4 // start of the trailing length field

    if (type === IDB && length >= 20) {
      interfaces.push({
        linkType: view.getUint16(off + 8, le),
        snapLength: view.getUint32(off + 12, le),
        unitsPerSecond: tsResolution(view, off + 16, end, le)
      })
    } else if ((type === EPB || type === OBSOLETE_PB) && length >= 32) {
      const interfaceId = type === EPB ? view.getUint32(off + 8, le) : view.getUint16(off + 8, le)
      const iface = interfaces[interfaceId]
      const captured = view.getUint32(off + 20, le)
      const original = view.getUint32(off + 24, le)
      if (iface && captured <= MAX_PACKET_BYTES && off + 28 + captured <= end) {
        packets.push({
          ts: toMillis(view.getUint32(off + 12, le), view.getUint32(off + 16, le), iface.unitsPerSecond),
          wireLength: original || captured,
          data: data.subarray(off + 28, off + 28 + captured),
          linkType: iface.linkType,
          interfaceId
        })
      }
    } else if (type === SPB && length >= 16) {
      const iface = interfaces[0]
      const original = view.getUint32(off + 8, le)
      let captured = Math.min(original, end - (off + 12))
      if (iface?.snapLength) captured = Math.min(captured, iface.snapLength)
      if (iface && captured > 0) {
        packets.push({
          // Simple Packet Blocks carry no timestamp.
          ts: Date.now(),
          wireLength: original,
          data: data.subarray(off + 12, off + 12 + captured),
          linkType: iface.linkType,
          interfaceId: 0
        })
      }
    }

    off += length
  }

  if (!sawHeader) return { packets, error: 'Not a pcapng file (missing section header).' }
  return { packets, error: null }
}

/** FNV-1a over the frame; cheap enough for every packet. */
function frameHash(bytes: Uint8Array): number {
  let h = 0x811c9dc5
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i]!
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/**
 * pktmon can log the same frame at more than one component (for example the
 * physical NIC and a virtual switch port). Counting both would double the
 * traffic, so identical frames seen again within `windowMs` are dropped.
 */
export function dropDuplicateFrames<T extends PcapPacket>(packets: T[], windowMs = 5): T[] {
  const out: T[] = []
  const recent: Array<{ hash: number; length: number; ts: number }> = []
  for (const packet of packets) {
    const hash = frameHash(packet.data)
    const length = packet.data.length
    const duplicate = recent.some(
      (r) => r.hash === hash && r.length === length && Math.abs(r.ts - packet.ts) <= windowMs
    )
    if (duplicate) continue
    out.push(packet)
    recent.push({ hash, length, ts: packet.ts })
    if (recent.length > 32) recent.shift()
  }
  return out
}
