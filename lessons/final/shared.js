/* The middle of the datapath, small enough for a phone. use: which wires and parts are lit for an instruction. */
const WIRE = {
  rd1: 'M92 80H168', rd2: 'M92 130H112', imm: 'M92 217H106V172H112', b: 'M140 150H168', addr: 'M222 120H250', store: 'M98 130V240H240V182H250',
  res: 'M236 120V64H314V100H322', load: 'M308 150H322', wb: 'M342 125H347V258H6V150H16'
};
const PATHS = {
  none: [], add: ['rd1', 'rd2', 'b', 'res', 'wb'], lw: ['rd1', 'imm', 'b', 'addr', 'load', 'wb'], sw: ['rd1', 'imm', 'b', 'addr', 'store'], beq: ['rd1', 'rd2', 'b'], addi: ['rd1', 'imm', 'b', 'res', 'wb']
};
const datapath = (at = 'none', only) => {
  const draw = s => {
    const lit = s.only || PATHS[s.at] || [], has = k => lit.includes(k), box = (x, y, w, h, on, lines) => `<rect class="bx${on ? ' on' : ''}" x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/>${lines.map((t, i) => `<text class="tx b in" x="${x + w / 2}" y="${y + h / 2 + 5 + (i - (lines.length - 1) / 2) * 17}" text-anchor="middle"${t.length > 8 ? ' style="font-size:14px"' : ''}>${t}</text>`).join('')}`;
    const mux = (x, y, h, on, a, b) => `<rect class="bx${on ? ' on' : ''}" x="${x}" y="${y}" width="${x > 300 ? 20 : 28}" height="${h}" rx="10"/><text class="tx in" x="${x + (x > 300 ? 10 : 14)}" y="${y + 22}" text-anchor="middle">${a}</text><text class="tx in" x="${x + (x > 300 ? 10 : 14)}" y="${y + h - 10}" text-anchor="middle">${b}</text>`;
    return Object.entries(WIRE).sort((p, q) => has(p[0]) - has(q[0])).map(([k, d]) => `<path class="ln${has(k) ? ' hot' : ''}" fill="none" d="${d}"/>`).join('') +
      box(16, 50, 76, 120, has('rd1'), ['Registers']) + box(16, 200, 76, 34, has('imm'), ['Extend']) + mux(112, 110, 82, has('b'), 0, 1) + box(168, 60, 54, 110, has('b'), ['ALU']) + box(250, 92, 58, 108, has('addr'), ['Data', 'mem.']) + mux(322, 80, 90, has('wb'), 0, 1) +
      '<text class="tx soft" x="126" y="98" text-anchor="middle">ALUSrc</text><text class="tx soft" x="306" y="50" text-anchor="middle">MemtoReg</text>';
  };
  return picture(draw, { h: 268, at, only, alt: 'Registers, the ALU and data memory, joined by two multiplexers. The wires in use are marked.' });
};
