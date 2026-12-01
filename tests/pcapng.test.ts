import { describe, expect, it } from 'vitest'
import { dropDuplicateFrames, isPcapng, parsePcapng } from '../src/backend/capture/pcapng.js'
import { decodeSegment } from '../src/backend/capture/pktmonSource.js'
import { parsePacket } from '../src/backend/parser/packet.js'
import { ethernet, ipv4Packet, pcapStream, tcpSegment, udpDatagram } from './fixtures.js'

/* Minimal pcapng writer, the same layout pktmon's etl2pcap produces. */

function pad4(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(Math.ceil(data.length / 4) * 4)
  out.set(data)
  return out
}

function block(type: number, body: Uint8Array, le = true): Uint8Array {
  const padded = pad4(body)
  const total = 12 + padded.length
  const out = new Uint8Array(total)
  const view = new DataView(out.buffer)
  view.setUint32(0, type, le)
  view.setUint32(4, total, le)
  out.set(padded, 8)
  view.setUint32(total - 4, total, le)
  return out
}

function shb(le = true): Uint8Array {
  const body = new Uint8Array(16)
  const view = new DataView(body.buffer)
  view.setUint32(0, 0x1a2b3c4d, le)
  view.setUint16(4, 1, le)
  view.setUint16(6, 0, le)
  view.setInt32(8, -1, le) // section length unknown
  view.setInt32(12, -1, le)
  return block(0x0a0d0d0a, body, le)
}

function idb(linkType: number, options?: { tsresol?: number }, le = true): Uint8Array {
  const opts: number[] = []
  if (options?.tsresol !== undefined) {
    const o = new Uint8Array(8)
    const v = new DataView(o.buffer)
    v.setUint16(0, 9, le)
    v.setUint16(2, 1, le)
    o[4] = options.tsresol
    opts.push(...o, 0, 0, 0, 0) // + opt_endofopt
  }
  const body = new Uint8Array(8 + opts.length)
  const view = new DataView(body.buffer)
  view.setUint16(0, linkType, le)
  view.setUint32(4, 0, le)
  body.set(opts, 8)
  return block(1, body, le)
}

function epb(interfaceId: number, tsUnits: bigint, frame: Uint8Array, le = true): Uint8Array {
  const body = new Uint8Array(20 + frame.length)
  const view = new DataView(body.buffer)
  view.setUint32(0, interfaceId, le)
  view.setUint32(4, Number(tsUnits >> 32n), le)
  view.setUint32(8, Number(tsUnits & 0xffffffffn), le)
  view.setUint32(12, frame.length, le)
  view.setUint32(16, frame.length + 100, le)
  body.set(frame, 20)
  return block(6, body, le)
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let off = 0
  for (const p of parts) {
    out.set(p, off)
    off += p.length
  }
  return out
}

const frameTcp = ethernet(0x0800, ipv4Packet(6, '192.168.1.10', '93.184.216.34', tcpSegment(50000, 443, new Uint8Array(10))))
const frameUdp = ethernet(0x0800, ipv4Packet(17, '192.168.1.10', '1.1.1.1', udpDatagram(53000, 53, new Uint8Array(12))))
const TS_US = 1_700_000_000_123_456n // microseconds

describe('pcapng reader (pktmon output)', () => {
  it('reads enhanced packet blocks with microsecond timestamps', () => {
    const file = concat(shb(), idb(1), epb(0, TS_US, frameTcp), epb(0, TS_US + 1000n, frameUdp))
    expect(isPcapng(file)).toBe(true)
    const { packets, error } = parsePcapng(file)
    expect(error).toBeNull()
    expect(packets).toHaveLength(2)
    expect(packets[0]!.linkType).toBe(1)
    expect(packets[0]!.ts).toBeCloseTo(1_700_000_000_123.456, 3)
    expect(packets[1]!.ts - packets[0]!.ts).toBeCloseTo(1, 2)
    expect(packets[0]!.wireLength).toBe(frameTcp.length + 100)
    expect(Array.from(packets[0]!.data)).toEqual(Array.from(frameTcp))

    const parsed = parsePacket(packets[0]!.data, packets[0]!.ts, packets[0]!.wireLength, packets[0]!.linkType)
    expect(parsed.srcIp).toBe('192.168.1.10')
    expect(parsed.dstIp).toBe('93.184.216.34')
    expect(parsed.dstPort).toBe(443)
  })

  it('honours if_tsresol (nanoseconds) and per-interface link types', () => {
    const tsNs = TS_US * 1000n
    const file = concat(shb(), idb(1), idb(1, { tsresol: 9 }), epb(1, tsNs, frameUdp))
    const { packets, error } = parsePcapng(file)
    expect(error).toBeNull()
    expect(packets).toHaveLength(1)
    expect(packets[0]!.interfaceId).toBe(1)
    expect(packets[0]!.ts).toBeCloseTo(1_700_000_000_123.456, 2)
  })

  it('reads big-endian sections', () => {
    const file = concat(shb(false), idb(1, undefined, false), epb(0, TS_US, frameTcp, false))
    const { packets, error } = parsePcapng(file)
    expect(error).toBeNull()
    expect(packets).toHaveLength(1)
    expect(Array.from(packets[0]!.data)).toEqual(Array.from(frameTcp))
  })

  it('skips unknown blocks and keeps packets before a truncated tail', () => {
    const unknown = block(0x00000005, new Uint8Array(12)) // interface statistics
    const good = concat(shb(), idb(1), unknown, epb(0, TS_US, frameTcp))
    const truncated = concat(good, epb(0, TS_US, frameUdp).subarray(0, 20))
    const { packets, error } = parsePcapng(truncated)
    expect(packets).toHaveLength(1)
    expect(error).toMatch(/Truncated/)
  })

  it('rejects data that is not pcapng', () => {
    const { packets, error } = parsePcapng(new Uint8Array(64))
    expect(packets).toHaveLength(0)
    expect(error).not.toBeNull()
  })

  it('drops the same frame logged at two components, keeps real repeats', () => {
    const file = concat(
      shb(),
      idb(1),
      idb(1),
      epb(0, TS_US, frameTcp),
      epb(1, TS_US + 200n, frameTcp), // same frame, second component, 0.2 ms later
      epb(0, TS_US + 50_000n, frameTcp) // genuinely sent again 50 ms later
    )
    const { packets } = parsePcapng(file)
    expect(packets).toHaveLength(3)
    expect(dropDuplicateFrames(packets)).toHaveLength(2)
  })
})

describe('pktmon segment decoding', () => {
  it('decodes a pcapng segment into packets with their link type', () => {
    const file = concat(shb(), idb(1), epb(0, TS_US, frameTcp), epb(0, TS_US + 10n, frameUdp))
    const out = decodeSegment(file)
    expect(out).toHaveLength(2)
    expect(out.every((p) => p.linkType === 1)).toBe(true)
  })

  it('still accepts classic pcap', () => {
    const out = decodeSegment(pcapStream([frameTcp, frameUdp]))
    expect(out).toHaveLength(2)
  })

  it('reports unreadable output without throwing', () => {
    const errors: string[] = []
    const out = decodeSegment(new Uint8Array(40).fill(7), { onError: (m) => errors.push(m) })
    expect(out).toHaveLength(0)
    expect(errors).toHaveLength(1)
  })
})
