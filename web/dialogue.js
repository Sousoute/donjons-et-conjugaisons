/* Boîtes de dialogue dessinées dans la page, à la place de alert(), confirm() et prompt().
 *
 * Pourquoi : dans l'application (Electron, sous Linux), une fenêtre native alert()/confirm()
 * fait perdre le clavier à la page — les champs de texte ne prennent plus rien tant qu'on
 * ne change pas de fenêtre. Et prompt() n'existe pas du tout dans Electron (il lève une erreur).
 *
 *   await Dialogue.alerte("Texte");
 *   if (!(await Dialogue.confirmer("Supprimer ?"))) return;
 *   const nom = await Dialogue.demander("Nouveau nom :", "6e A");   // null si Annuler
 *
 * Une seule boîte à la fois (les suivantes attendent leur tour). Entrée valide, Échap annule ;
 * le clavier n'atteint pas le jeu pendant qu'une boîte est ouverte ; à la fermeture, le focus
 * revient sur l'élément qui l'avait. Ce fichier existe en deux copies identiques :
 * web/dialogue.js et application/menu/dialogue.js (vérifié par tests/test_dialogue.py).
 */
const Dialogue = (() => {
  let file = Promise.resolve();
  const STYLE = `
.dlg-fond { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center;
  background: #000000b3; backdrop-filter: blur(2px); }
.dlg { background: #1b1714; color: #eadfc8; border: 1px solid #8a6d3b; border-radius: 10px; padding: 18px 20px 14px;
  width: min(460px, 92vw); box-shadow: 0 10px 40px #000c; font: inherit; text-align: left; }
.dlg p { margin: 0 0 12px; white-space: pre-line; line-height: 1.45; }
.dlg input { width: 100%; box-sizing: border-box; margin: 0 0 12px; padding: 8px 10px; font: inherit;
  background: #0f0d0b; color: #f3ead8; border: 1px solid #6b5636; border-radius: 6px; }
.dlg .dlg-boutons { display: flex; justify-content: flex-end; gap: 8px; }
.dlg button { font: inherit; padding: 7px 16px; border-radius: 6px; cursor: pointer; border: 1px solid #6b5636;
  background: #2a231d; color: #eadfc8; }
.dlg button.dlg-ok { background: #7a2a1e; border-color: #b0493a; color: #fff; font-weight: 600; }
.dlg button:focus-visible, .dlg input:focus-visible { outline: 2px solid #e9d3a1; outline-offset: 2px; }`;

  function styler() {
    if (document.getElementById("dlg-style")) return;
    const s = document.createElement("style"); s.id = "dlg-style"; s.textContent = STYLE; document.head.append(s);
  }
  function bouton(texte, classe) { const b = document.createElement("button"); b.type = "button"; b.className = classe; b.textContent = texte; return b; }

  function ouvrir(o) {
    return new Promise(fin => {
      styler();
      const avant = document.activeElement;
      const fond = document.createElement("div"); fond.className = "dlg-fond";
      const boite = document.createElement("div"); boite.className = "dlg";
      boite.setAttribute("role", o.sorte === "alerte" ? "alertdialog" : "dialog"); boite.setAttribute("aria-modal", "true");
      const p = document.createElement("p"); p.id = "dlg-texte-" + Date.now(); p.textContent = String(o.texte ?? "");
      boite.setAttribute("aria-labelledby", p.id); boite.append(p);
      let champ = null;
      if (o.sorte === "demander") {
        champ = document.createElement("input"); champ.type = "text"; champ.value = o.defaut == null ? "" : String(o.defaut);
        champ.setAttribute("aria-labelledby", p.id); boite.append(champ);
      }
      const ok = bouton(o.sorte === "alerte" ? "OK" : (o.ok || "OK"), "dlg-ok"), annuler = o.sorte === "alerte" ? null : bouton(o.annuler || "Annuler", "dlg-annuler");
      const rangee = document.createElement("div"); rangee.className = "dlg-boutons";
      if (annuler) rangee.append(annuler); rangee.append(ok); boite.append(rangee); fond.append(boite);

      const fermer = valeur => {
        window.removeEventListener("keydown", touche, true);
        fond.remove();
        if (avant && avant.isConnected && typeof avant.focus === "function") avant.focus();
        fin(valeur);
      };
      const valider = () => fermer(o.sorte === "demander" ? champ.value : true);
      const refuser = () => fermer(o.sorte === "demander" ? null : o.sorte === "alerte" ? undefined : false);
      ok.onclick = valider; if (annuler) annuler.onclick = refuser;
      // Tout le clavier reste dans la boîte : le jeu (déplacements, Échap = pause…) ne le voit pas.
      const touche = ev => {
        ev.stopImmediatePropagation();
        if (ev.key === "Escape") { ev.preventDefault(); refuser(); }
        else if (ev.key === "Enter" && !(document.activeElement && document.activeElement.classList.contains("dlg-annuler"))) { ev.preventDefault(); valider(); }
        else if (ev.key === "Tab") {
          const f = [champ, annuler, ok].filter(Boolean), i = f.indexOf(document.activeElement);
          ev.preventDefault(); f[(i + (ev.shiftKey ? f.length - 1 : 1)) % f.length].focus();
        }
      };
      window.addEventListener("keydown", touche, true);
      document.body.append(fond);
      if (champ) { champ.focus(); champ.select(); } else ok.focus();
    });
  }
  // Les boîtes s'enchaînent sans se superposer.
  function enFile(o) { const r = file.then(() => ouvrir(o)); file = r.catch(() => {}); return r; }

  return {
    alerte: texte => enFile({ sorte: "alerte", texte }),
    confirmer: (texte, options) => enFile(Object.assign({ sorte: "confirmer", texte }, options)),
    demander: (texte, defaut) => enFile({ sorte: "demander", texte, defaut }),
  };
})();
