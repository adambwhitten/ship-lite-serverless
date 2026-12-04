// Ship Lite Bridge: runs agent requests from Ship Lite in this Figma file.
// The UI (ui.html) talks to Ship Lite on this Mac; this side does the work.

// Full: the status with a line of help. Quiet: just the mark and a dot.
const SIZES = { full: { width: 260, height: 88 }, quiet: { width: 76, height: 32 } };

figma.showUI(__html__, { ...SIZES.full, themeColors: true });
figma.clientStorage.getAsync('quiet').then((quiet) => {
  if (quiet) {
    figma.ui.resize(SIZES.quiet.width, SIZES.quiet.height);
    figma.ui.postMessage({ type: 'mode', quiet: true });
  }
});

async function setQuiet(quiet) {
  const size = quiet ? SIZES.quiet : SIZES.full;
  figma.ui.resize(size.width, size.height);
  await figma.clientStorage.setAsync('quiet', quiet);
}

const MIXED = 'mixed';

function hello() {
  figma.ui.postMessage({
    type: 'hello',
    file: figma.root.name,
    page: figma.currentPage.name,
    user: figma.currentUser ? figma.currentUser.name : '',
    editor: figma.editorType,
  });
}

figma.on('currentpagechange', hello);
figma.on('selectionchange', hello);
figma.on('close', () => figma.ui.postMessage({ type: 'goodbye' }));

function plain(value) {
  if (value === figma.mixed) return MIXED;
  if (value === undefined || typeof value === 'function') return undefined;
  if (typeof value === 'symbol') return String(value);
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) {
      const v = plain(value[key]);
      if (v !== undefined) out[key] = v;
    }
    return out;
  }
  return value;
}

function hex(c) {
  const to = (n) => Math.round(n * 255).toString(16).padStart(2, '0');
  return `#${to(c.r)}${to(c.g)}${to(c.b)}`;
}

function paints(list) {
  if (list === figma.mixed) return MIXED;
  if (!Array.isArray(list) || list.length === 0) return undefined;
  return list.map((p) => {
    if (p.type === 'SOLID') {
      const opacity = p.opacity === undefined ? 1 : p.opacity;
      return opacity < 1 ? `${hex(p.color)} ${Math.round(opacity * 100)}%` : hex(p.color);
    }
    if (p.type === 'IMAGE') return { type: 'IMAGE', scaleMode: p.scaleMode, imageHash: p.imageHash };
    return { type: p.type };
  });
}

function describe(node, depth) {
  const d = { id: node.id, name: node.name, type: node.type };
  if (node.visible === false) d.visible = false;
  if ('x' in node && node.type !== 'PAGE') {
    d.x = Math.round(node.x);
    d.y = Math.round(node.y);
    d.width = Math.round(node.width);
    d.height = Math.round(node.height);
  }
  if ('layoutMode' in node && node.layoutMode !== 'NONE') {
    d.layout = {
      mode: node.layoutMode,
      gap: node.itemSpacing,
      padding: [node.paddingTop, node.paddingRight, node.paddingBottom, node.paddingLeft],
      primaryAlign: node.primaryAxisAlignItems,
      counterAlign: node.counterAxisAlignItems,
      wrap: node.layoutWrap,
    };
  }
  if ('layoutSizingHorizontal' in node) {
    d.sizing = [node.layoutSizingHorizontal, node.layoutSizingVertical];
  }
  if ('fills' in node) d.fills = paints(node.fills);
  if ('strokes' in node && node.strokes.length) {
    d.strokes = paints(node.strokes);
    d.strokeWeight = plain(node.strokeWeight);
  }
  if ('cornerRadius' in node && node.cornerRadius) d.radius = plain(node.cornerRadius);
  if ('opacity' in node && node.opacity < 1) d.opacity = node.opacity;
  if ('effects' in node && node.effects.length) d.effects = node.effects.map((e) => e.type);
  if (node.type === 'TEXT') {
    d.text = node.characters;
    d.font = plain(node.fontName);
    d.fontSize = plain(node.fontSize);
    d.lineHeight = plain(node.lineHeight);
    d.letterSpacing = plain(node.letterSpacing);
    d.textAlign = node.textAlignHorizontal;
    if (node.textStyleId && node.textStyleId !== figma.mixed) d.textStyleId = node.textStyleId;
  }
  if ('fillStyleId' in node && node.fillStyleId && node.fillStyleId !== figma.mixed) {
    d.fillStyleId = node.fillStyleId;
  }
  if ('boundVariables' in node && node.boundVariables && Object.keys(node.boundVariables).length) {
    d.variables = plain(node.boundVariables);
  }
  if (node.type === 'COMPONENT' || node.type === 'COMPONENT_SET') d.key = node.key;
  if (node.type === 'INSTANCE') d.componentProperties = plain(node.componentProperties);
  if ('children' in node) {
    if (depth > 0) d.children = node.children.map((c) => describe(c, depth - 1));
    else d.childCount = node.children.length;
  }
  return d;
}

async function target(nodeId) {
  if (nodeId) {
    const node = await figma.getNodeByIdAsync(String(nodeId).replace('-', ':'));
    if (!node) throw new Error(`No node with id ${nodeId} in this file.`);
    // Pages other than the open one load on demand.
    if (node.type === 'PAGE') await node.loadAsync();
    return [node];
  }
  if (figma.currentPage.selection.length) return figma.currentPage.selection.slice();
  return [figma.currentPage];
}

/** Every page with how much is on it, for when a link lands on an empty one
 *  (often a "❖ SECTION" divider in the page list). */
async function pageList() {
  const pages = [];
  for (const p of figma.root.children) {
    await p.loadAsync();
    pages.push(`${p.name.trim()} (${p.id}, ${p.children.length} items)`);
  }
  return `Pages in this file: ${pages.join('; ')}.`;
}

async function read(args) {
  const nodes = await target(args.nodeId);
  const depth = typeof args.depth === 'number' ? args.depth : 3;
  const out = {
    file: figma.root.name,
    page: figma.currentPage.name,
    from: args.nodeId ? 'node' : figma.currentPage.selection.length ? 'selection' : 'page',
    nodes: nodes.map((n) => describe(n, depth)),
  };
  if (nodes.length === 1 && nodes[0].type === 'PAGE' && nodes[0].children.length === 0) {
    out.note = `This page is empty, probably a divider. ${await pageList()}`;
  }
  return out;
}

async function png(args) {
  const nodes = await target(args.nodeId);
  const node = nodes.length === 1 ? nodes[0] : null;
  if (!node) throw new Error('Select one thing, or pass a nodeId, to take a screenshot.');
  if (node.type === 'PAGE') {
    const frames = node.children.filter((c) => 'exportAsync' in c && c.visible !== false);
    if (!frames.length) throw new Error(`"${node.name}" is empty. ${await pageList()}`);
    const group = frames.length === 1 ? frames[0] : null;
    if (!group) {
      throw new Error(
        `The page has ${frames.length} top-level items. Select one, or pass the nodeId of a frame from figma_read.`
      );
    }
    return png({ nodeId: group.id, scale: args.scale });
  }
  const bytes = await node.exportAsync({
    format: 'PNG',
    constraint: { type: 'SCALE', value: args.scale || 1 },
  });
  return { base64: figma.base64Encode(bytes), label: `${node.name} (${node.id})` };
}

async function svg(args) {
  const [node] = await target(args.nodeId);
  if (!('exportAsync' in node) || node.type === 'PAGE') {
    throw new Error('Pick a frame, group, component or vector to export as SVG.');
  }
  return node.exportAsync({ format: 'SVG_STRING' });
}

async function designSystem() {
  const out = {};
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  out.variables = [];
  for (const c of collections) {
    const vars = [];
    for (const id of c.variableIds) {
      const v = await figma.variables.getVariableByIdAsync(id);
      if (!v) continue;
      const values = {};
      for (const mode of c.modes) {
        const raw = v.valuesByMode[mode.modeId];
        values[mode.name] =
          raw && typeof raw === 'object' && 'r' in raw ? hex(raw) : plain(raw);
      }
      vars.push({ id: v.id, name: v.name, type: v.resolvedType, values });
    }
    out.variables.push({ collection: c.name, modes: c.modes.map((m) => m.name), variables: vars });
  }
  out.paintStyles = (await figma.getLocalPaintStylesAsync()).map((s) => ({
    id: s.id,
    name: s.name,
    paints: paints(s.paints),
  }));
  out.textStyles = (await figma.getLocalTextStylesAsync()).map((s) => ({
    id: s.id,
    name: s.name,
    font: plain(s.fontName),
    fontSize: s.fontSize,
    lineHeight: plain(s.lineHeight),
  }));
  out.effectStyles = (await figma.getLocalEffectStylesAsync()).map((s) => ({ id: s.id, name: s.name }));
  await figma.loadAllPagesAsync();
  out.components = figma.root
    .findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] })
    .filter((n) => n.type === 'COMPONENT_SET' || n.parent.type !== 'COMPONENT_SET')
    .slice(0, 300)
    .map((n) => ({ id: n.id, name: n.name, type: n.type, key: n.key, page: pageOf(n) }));
  try {
    const libs = await figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync();
    out.libraryVariableCollections = libs.map((l) => ({
      library: l.libraryName,
      name: l.name,
      key: l.key,
    }));
  } catch (e) {
    out.libraryVariableCollections = `Not available: ${e.message || e}`;
  }
  return out;
}

function pageOf(node) {
  let n = node;
  while (n && n.type !== 'PAGE') n = n.parent;
  return n ? n.name : '';
}

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

async function run(args) {
  const fn = new AsyncFunction('figma', String(args.code));
  return plain(await fn(figma));
}

const OPS = { read, png, svg, design_system: designSystem, run };

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'ready') {
    hello();
    return;
  }
  if (msg.type === 'quiet') {
    await setQuiet(Boolean(msg.quiet));
    return;
  }
  if (msg.type !== 'command') return;
  const op = OPS[msg.op];
  try {
    if (!op) throw new Error(`Unknown request: ${msg.op}`);
    const value = await op(msg.args || {});
    figma.ui.postMessage({ type: 'result', id: msg.id, ok: true, value });
  } catch (e) {
    figma.ui.postMessage({
      type: 'result',
      id: msg.id,
      ok: false,
      error: e && e.message ? e.message : String(e),
    });
  }
};
