import { svg } from './util.js';

/**
 * The pouring stream.
 *
 * Two things separate a drawn stream from a photographed one: a real stream has
 * no clean edges, and no flat colour. So the outline runs through a turbulence
 * displacement filter whose seed changes every frame, and the fill is a gradient
 * sampled from the actual drink photograph.
 */

export const VIEW = { w: 246, h: 300 };
const POUR_X = 0.60;   // off centre, near the wall — as they pour it
const TOP_Y = -34;     // stream enters from above the frame

export function createPour(root, geometry) {
  const nodes = {};
  const defs = svg('defs');

  const fill = svg('linearGradient', { id: 'pourfill', x1: '0', y1: '0', x2: '1', y2: '0' });
  nodes.stopDark = svg('stop', { offset: '0.02', 'stop-opacity': '0.96' });
  nodes.stopMid = svg('stop', { offset: '0.46', 'stop-opacity': '0.90' });
  nodes.stopLite = svg('stop', { offset: '0.86', 'stop-opacity': '0.98' });
  fill.append(nodes.stopDark, nodes.stopMid, nodes.stopLite);
  defs.append(fill);

  const warp = svg('filter', { id: 'pourwarp', x: '-120%', y: '-16%', width: '340%', height: '132%' });
  nodes.noise = svg('feTurbulence', {
    type: 'fractalNoise', baseFrequency: '0.045 0.012', numOctaves: '2', seed: '1', result: 'n',
  });
  warp.append(
    nodes.noise,
    svg('feDisplacementMap', {
      in: 'SourceGraphic', in2: 'n', scale: '5.5',
      xChannelSelector: 'R', yChannelSelector: 'G', result: 'warped',
    }),
    svg('feGaussianBlur', { in: 'warped', stdDeviation: '0.9' })
  );
  defs.append(warp);

  const soft = svg('filter', { id: 'hlblur', x: '-160%', y: '-16%', width: '420%', height: '132%' });
  soft.append(svg('feGaussianBlur', { stdDeviation: '1.3' }));
  defs.append(soft);

  const splash = svg('filter', { id: 'splashblur', x: '-120%', y: '-360%', width: '340%', height: '820%' });
  splash.append(svg('feGaussianBlur', { stdDeviation: '3.8' }));
  defs.append(splash);

  const surf = svg('linearGradient', { id: 'surfgrad', x1: '0', y1: '0', x2: '0', y2: '1' });
  surf.append(
    svg('stop', { offset: '0', 'stop-color': '#000000', 'stop-opacity': '0.28' }),
    svg('stop', { offset: '0.55', 'stop-color': '#000000', 'stop-opacity': '0.03' }),
    svg('stop', { offset: '1', 'stop-color': '#FFFFFF', 'stop-opacity': '0.15' })
  );
  defs.append(surf);
  root.append(defs);

  nodes.surface = svg('path', { fill: 'url(#surfgrad)' });
  nodes.ripple1 = svg('ellipse', { filter: 'url(#splashblur)', fill: 'none', stroke: '#FFFFFF', 'stroke-opacity': '0.16', 'stroke-width': '1.8' });
  nodes.ripple2 = svg('ellipse', { filter: 'url(#splashblur)', fill: 'none', stroke: '#FFFFFF', 'stroke-opacity': '0.10', 'stroke-width': '1.4' });
  nodes.well = svg('ellipse', { filter: 'url(#splashblur)', fill: '#000000', 'fill-opacity': '0.20' });
  nodes.body = svg('path', { filter: 'url(#pourwarp)', fill: 'url(#pourfill)' });
  nodes.spec = svg('path', { filter: 'url(#hlblur)', fill: '#FFFFFF', 'fill-opacity': '0.5' });
  nodes.foam = svg('ellipse', { filter: 'url(#splashblur)', fill: '#FFFFFF', 'fill-opacity': '0.32' });
  nodes.dropA = svg('ellipse', { 'fill-opacity': '0.5' });
  nodes.dropB = svg('ellipse', { 'fill-opacity': '0.36' });

  const drawn = ['surface', 'ripple1', 'ripple2', 'well', 'body', 'spec', 'foam', 'dropA', 'dropB'];
  drawn.forEach((k) => {
    nodes[k].setAttribute('opacity', '0');
    root.append(nodes[k]);
  });

  /** Stream narrows as it accelerates — continuity, not decoration. */
  function ribbon(cx, yEnd, sway, inset = 0, widthMul = 1) {
    const steps = 9;
    const left = [];
    const right = [];
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      const y = TOP_Y + (yEnd - TOP_Y) * u;
      const hw = (5.6 - 2.4 * Math.sqrt(u)) * widthMul;
      const x = cx + sway * u * u + inset * hw;
      left.push(`${(x - hw).toFixed(2)} ${y.toFixed(2)}`);
      right.push(`${(x + hw).toFixed(2)} ${y.toFixed(2)}`);
    }
    return `M ${left.join(' L ')} L ${right.reverse().join(' L ')} Z`;
  }

  function draw(surfacePct, tones, phase) {
    const y = (surfacePct / 100) * VIEW.h;
    const cx = POUR_X * VIEW.w;
    const sway = Math.sin(phase * 1.4) * 2.2;

    nodes.stopDark.setAttribute('stop-color', tones.dark);
    nodes.stopMid.setAttribute('stop-color', tones.mid);
    nodes.stopLite.setAttribute('stop-color', tones.lite);

    // A new noise field each frame is what reads as liquid rather than a shape
    // that happens to be wobbling.
    nodes.noise.setAttribute('seed', String(Math.floor(phase * 6) % 90));

    const hw = geometry.halfWidthAt(surfacePct) * VIEW.w;
    const ry = hw * geometry.ELLIPSE;
    const scx = geometry.CENTRE_X * VIEW.w;
    nodes.surface.setAttribute(
      'd',
      `M ${scx - hw} ${y} A ${hw} ${ry} 0 0 0 ${scx + hw} ${y} A ${hw} ${ry} 0 0 0 ${scx - hw} ${y} Z`
    );

    nodes.body.setAttribute('d', ribbon(cx, y, sway));
    nodes.spec.setAttribute('d', ribbon(cx, y, sway, 0.44, 0.2));

    const ix = cx + sway;
    Object.assign(nodes.well.attributes, {});
    nodes.well.setAttribute('cx', ix); nodes.well.setAttribute('cy', y + 3.5);
    nodes.well.setAttribute('rx', 19); nodes.well.setAttribute('ry', 5.2);
    nodes.foam.setAttribute('cx', ix); nodes.foam.setAttribute('cy', y + 1);
    nodes.foam.setAttribute('rx', 11.5); nodes.foam.setAttribute('ry', 3.2);

    const ring = (node, t) => {
      const r = Math.min(12 + t * 46, hw * 0.94);
      node.setAttribute('cx', ix);
      node.setAttribute('cy', y + 2);
      node.setAttribute('rx', r);
      node.setAttribute('ry', r * geometry.ELLIPSE * 1.15);
      node.setAttribute('opacity', (1 - t).toFixed(2));
    };
    ring(nodes.ripple1, (phase * 0.5) % 1);
    ring(nodes.ripple2, (phase * 0.5 + 0.5) % 1);

    nodes.dropA.setAttribute('cx', ix - 16 - Math.sin(phase * 3.1) * 3);
    nodes.dropA.setAttribute('cy', y - 6 - Math.abs(Math.sin(phase * 3.1)) * 7);
    nodes.dropA.setAttribute('rx', 1.9); nodes.dropA.setAttribute('ry', 2.7);
    nodes.dropA.setAttribute('fill', tones.mid);
    nodes.dropB.setAttribute('cx', ix + 14 + Math.cos(phase * 2.6) * 3);
    nodes.dropB.setAttribute('cy', y - 5 - Math.abs(Math.cos(phase * 2.6)) * 5);
    nodes.dropB.setAttribute('rx', 1.4); nodes.dropB.setAttribute('ry', 1.9);
    nodes.dropB.setAttribute('fill', tones.lite);

    ['surface', 'well', 'body', 'spec', 'foam', 'dropA', 'dropB'].forEach((k) =>
      nodes[k].setAttribute('opacity', '1')
    );
  }

  function clear() {
    drawn.forEach((k) => nodes[k].setAttribute('opacity', '0'));
  }

  return { draw, clear };
}
