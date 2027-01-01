// Processus de reconnaissance : reçoit le son du micro, renvoie les textes. Rien ne quitte l'ordinateur.
const { ouvre } = require('./ecoute.cjs');
let moteur, panne; try { moteur = ouvre(process.argv[2]); } catch (e) { panne = 'moteur vocal indisponible (' + e.message.split('\n')[0] + ')'; console.error(e); }
process.parentPort.on('message', ({ ports: [port] }) => {
  port.on('message', ({ data: m }) => {
    if (panne) { port.postMessage({ erreur: panne }); return; }
    try { if (m.debut) moteur.oublie(); else for (const r of moteur.entend(m.son, m.taux)) port.postMessage(r); } catch (e) { port.postMessage({ erreur: e.message }); }
  });
  port.start();
});
