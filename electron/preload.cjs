// Ponte mínima e somente leitura: a página sabe que está no app desktop, nada mais.
const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("estudopathDesktop", {
  isDesktop: true,
  platform: process.platform,
});
