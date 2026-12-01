// electron-builder descarta node_modules/ de extraResources mesmo com filtro;
// este hook copia as dependências do servidor standalone depois do empacotamento.
const fs = require("node:fs");
const path = require("node:path");

exports.default = async function afterPack(context) {
  const src = path.join(context.packager.projectDir, "electron-stage", "standalone", "node_modules");
  const dest = path.join(context.appOutDir, "resources", "standalone", "node_modules");
  if (!fs.existsSync(src)) throw new Error(`node_modules do standalone não encontrado: ${src}`);
  fs.cpSync(src, dest, { recursive: true, dereference: true });
  console.log(`  • afterPack: node_modules copiado para ${path.relative(context.packager.projectDir, dest)}`);
};
