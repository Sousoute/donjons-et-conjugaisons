/* Espace enseignant : « Prochaine séance », questions signalées, sauvegardes.
   Chargé avant prof.js, dont il utilise les outils ($, el, api, D, pct, selecteurGroupe…) au moment de l'affichage. */

/* ---------------------------------------------------------------- PROCHAINE SÉANCE */
async function vueSeance(v) {
  verifierFiltre();
  const gid = D.groupes.length ? groupeFiltre : "*";
  const s = await api("/api/prof/seance", { groupe: gid });
  if (onglet !== "seance") return;
  const plur = (n, un, des) => n + " " + (n > 1 ? des : un);
  v.append(el("div", { class: "filtres" }, selecteurGroupe(rendre),
    s.notions.length ? el("button", { class: "btn", onclick: () => { document.body.classList.add("imprime-seance"); window.print(); document.body.classList.remove("imprime-seance"); } }, "🖨 Imprimer") : null));
  v.append(el("p", { class: "aide" }, "Réponses des " + s.jours + " derniers jours (" + s.nb_reponses + "). Un élève figure dans un groupe s'il réussit moins de " + s.seuil +
    " % de ses dernières réponses sur la notion, avec au moins " + s.minimum + " réponses. S'il vient d'en réussir cinq de suite, il n'y figure plus."));
  if (!s.notions.length) v.append(el("div", { class: "panneau" }, el("h3", {}, "Aucun groupe de besoin"),
    el("p", {}, s.nb_reponses ? "Aucune notion ne demande de reprise pour le moment." : "Pas encore assez de réponses pour conclure. Revenez après une séance de jeu.")));

  s.notions.slice(0, 8).forEach((n, i) => {
    const eleves = el("div", { class: "sc-eleves" }, n.besoin.map(b => el("span", { class: "sc-eleve", title: b.n + " réponses" + (b.sur_faux ? ", dont " + plur(b.sur_faux, "erreur « sûr »", "erreurs « sûr »") : "") },
      el("b", {}, b.pseudo), " ", pct(b.taux), b.sur_faux >= 2 ? el("span", { class: "sc-sur", title: "Se trompe en étant sûr(e) : conception fausse installée" }, " ⚠ " + b.sur_faux) : null)));
    const ex = el("ul", { class: "sc-exemples" }, n.exemples.map(e => el("li", {}, e.question, el("div", {}, el("span", { class: "ok" }, "Attendu : " + e.solution),
      e.erreur ? el("span", { class: "ko" }, "  ·  Répondu le plus souvent : " + e.erreur) : null, el("small", {}, "  (" + plur(e.eleves, "élève", "élèves") + ")")))));
    v.append(el("div", { class: "panneau sc-notion" + (i < 2 ? " prioritaire" : "") },
      el("h3", {}, (i < 2 ? "Priorité " + (i + 1) + " — " : "") + n.notion, el("small", {}, (n.point ? "  Point " + n.point + " · " : "  ") + n.lecon + " · " + plur(n.besoin.length, "élève", "élèves"))),
      eleves,
      el("p", {}, el("b", {}, "À reprendre au tableau :")), ex,
      n.appuis.length ? el("p", {}, el("b", {}, "Peuvent expliquer aux autres : "), n.appuis.map(a => a.pseudo + " (" + a.taux + " %)").join(", ")) : null,
      el("p", { class: "aide-mini" }, n.sur_faux * 2 >= n.besoin.reduce((t, b) => t + Math.round(b.n * (100 - b.taux) / 100), 0)
        ? "La plupart des erreurs sont commises avec assurance : partez de leur réponse et faites-la mettre en défaut par un contre-exemple. Réexpliquer la règle ne suffira pas."
        : "Les élèves hésitent plus qu'ils ne se trompent avec assurance : un rappel de la règle, puis cinq minutes d'entraînement guidé, sont le bon levier.")));
  });

  const blocs = el("div", { class: "sc-colonnes" });
  if (s.bloques.length) {
    const t = el("table", {}, el("tr", {}, ["Élève", "Boss", "Meilleur score", ""].map(h => el("th", {}, h))));
    s.bloques.forEach(b => t.append(el("tr", {}, el("td", {}, el("b", {}, b.pseudo)), el("td", {}, (b.point ? "Point " + b.point + " · " : "") + b.boss), el("td", {}, b.meilleur != null ? pct(b.meilleur) : "—"),
      el("td", {}, el("button", { class: "btn petit", onclick: async () => { await api("/api/prof/eleves/tentative", { id: b.id, zone: b.zone }); toast("Une tentative accordée à " + b.pseudo + "."); recharger(); } }, "+1 tentative")))));
    blocs.append(el("div", { class: "panneau" }, el("h3", {}, "Bloqués devant un boss"),
      el("p", { class: "aide-mini" }, "Plus de tentative. Faites travailler la notion avant d'en accorder une nouvelle : recommencer aussitôt ne mesure que la chance."), t));
  }
  if (s.trop_surs.length) blocs.append(el("div", { class: "panneau" }, el("h3", {}, "Se trompent en étant sûrs"),
    el("p", { class: "aide-mini" }, "Au moins 30 % de leurs « Je suis sûr(e) » sont faux. Faites-leur justifier leur choix à voix haute avant de valider."),
    el("p", {}, s.trop_surs.map(t => t.pseudo + " (" + t.pct + " %)").join(", "))));
  if (s.inactifs.length && s.nb_reponses) blocs.append(el("div", { class: "panneau" }, el("h3", {}, "Aucune réponse depuis " + s.jours + " jours"), el("p", {}, s.inactifs.join(", "))));
  v.append(blocs);
}

/* ---------------------------------------------------------------- QUESTIONS SIGNALÉES */
async function blocSignalements() {
  const l = (await api("/api/prof/signalements", {})).questions;
  const box = el("div", { class: "panneau", style: "margin-bottom:12px" }, el("h3", {}, "🚩 Questions signalées par les élèves" + (l.length ? " (" + l.length + ")" : "")));
  if (!l.length) { box.append(el("p", { class: "aide-mini" }, "Aucune. Après chaque correction, l'élève peut signaler la question en choisissant un motif.")); return box; }
  box.append(el("p", { class: "aide" }, "Une question fausse ou ambiguë enseigne une erreur, et la révision espacée l'ancre : traitez ces signalements en premier. Corriger la question la retire de la liste."));
  l.forEach(q => box.append(el("div", { class: "sg-question" },
    el("div", {}, el("small", {}, q.lieu), el("div", {}, el("b", {}, q.question)), el("div", {}, "Attendu : ", el("span", { class: "ok" }, q.solution), q.taux_erreur != null ? el("small", {}, "  · " + q.taux_erreur + " % d'erreur sur " + q.n + " réponse" + (q.n > 1 ? "s" : "")) : null),
      q.expl ? el("div", { class: "aide-mini" }, "💡 " + q.expl) : null,
      el("ul", {}, q.signalements.map(s => el("li", {}, el("b", {}, s.pseudo), " : " + s.motif + (s.r ? " — a répondu « " + s.r + " »" : ""))))),
    el("div", { class: "sg-actions" },
      el("button", { class: "btn petit principal", onclick: () => corrigerQuestion(q) }, "✎ Corriger la question"),
      el("button", { class: "btn petit", onclick: async () => { await api("/api/prof/signalements/traiter", { qid: q.qid }); recharger(); } }, "Question correcte, classer")))));
  return box;
}
function corrigerQuestion(q) {
  const z = D.zones.find(x => x.id === q.zone);
  if (!z) return;
  onglet = "contenu"; carteFiltre = z.carte || "village";
  $$("[data-onglet]").forEach(x => x.classList.toggle("actif", x.dataset.onglet === "contenu"));
  ouvrirZone(z); sectionZone = "questions"; qEdition = q.ligne; rendre();
  const f = $(".ct-q.edition"); if (f) f.scrollIntoView({ block: "center" });
}

/* ---------------------------------------------------------------- SAUVEGARDES */
let suiviCopie = null;
async function vueSauvegardes(v) {
  const s = await api("/api/prof/sauvegardes", {});
  if (onglet !== "sauvegardes") return;
  const taille = o => o > 1e6 ? (o / 1e6).toFixed(1).replace(".", ",") + " Mo" : Math.max(1, Math.round(o / 1000)) + " Ko";
  const quand = t => new Date(t * 1000).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
  // --- clé USB
  const cle = el("div", { class: "panneau" }, el("h3", {}, "Copie sur clé USB"),
    el("p", { class: s.alerte ? "sv-alerte" : "" }, s.jours == null ? "Aucune copie hors de ce PC pour l'instant : si son disque tombe en panne, tout est perdu." :
      "Dernière copie : " + (s.jours === 0 ? "aujourd'hui" : s.jours === 1 ? "hier" : "il y a " + s.jours + " jours") + ", sur « " + s.derniere.cle + " »." + (s.alerte ? " Il est temps d'en refaire une." : "")));
  if (s.copie.en_cours) {
    cle.append(el("p", {}, "Copie en cours sur « " + s.copie.cle + " » : " + Math.min(99, Math.round(100 * s.copie.fait / s.copie.total)) + " %. Ne retirez pas la clé. Les élèves peuvent continuer à jouer."));
    clearTimeout(suiviCopie); suiviCopie = setTimeout(() => { if (onglet === "sauvegardes") recharger(); }, 1000);
  } else {
    if (s.copie.erreur) cle.append(el("p", { class: "sv-alerte" }, s.copie.erreur));
    if (!s.cles.length) cle.append(el("p", {}, "Branchez une clé USB sur ce PC, attendez que Zorin l'affiche, puis cliquez sur « Actualiser »."), el("button", { class: "btn", onclick: recharger }, "↻ Actualiser"));
    s.cles.forEach(c => cle.append(el("p", {}, el("button", { class: "btn principal", onclick: async () => {
      try { await api("/api/prof/sauvegardes/cle", { chemin: c.chemin }); recharger(); } catch (e) { Dialogue.alerte(e.message); }
    } }, "💾 Tout copier sur « " + c.nom + " »"), c.connue ? el("small", {}, "  Clé déjà utilisée : la copie se fait toute seule chaque jour où elle est branchée.") : null)));
  }
  cle.append(el("p", { class: "aide" }, "La copie contient tout : élèves, progression, questions, réglages, images, musiques et voix. Une fois une clé utilisée, le jeu y refait une copie chaque jour où elle est branchée (les 5 dernières sont gardées). " +
    "Elle contient les pseudos et les codes de vos élèves : ne la laissez pas traîner."));
  // --- sauvegardes disponibles
  const t = el("table", {}, el("tr", {}, ["Date", "Contenu", "Où", ""].map(h => el("th", {}, h))));
  const MOTIF = { "manuelle": "faite à la main", "avant-suppression": "juste avant une suppression", "avant-restauration": "juste avant une restauration", "avant-mise-a-jour": "juste avant une mise à jour" };
  s.liste.forEach(b => {
    const m = Object.keys(MOTIF).find(k => b.nom.includes(k));
    t.append(el("tr", {}, el("td", {}, quand(b.t), m ? el("div", { class: "aide-mini" }, MOTIF[m]) : null),
      el("td", {}, b.abimee ? el("span", { class: "ko" }, "fichier abîmé") : (b.eleves ?? "?") + " élève" + (b.eleves > 1 ? "s" : "") + ", " + (b.reponses ?? "?") + " réponses · " + taille(b.taille)),
      el("td", {}, b.source ? "Clé « " + b.source.split("/").pop() + " » (complète)" : "Ce PC"),
      el("td", {}, b.abimee ? null : el("button", { class: "btn petit danger", onclick: async () => {
        if (!(await Dialogue.confirmer("Revenir à la sauvegarde du " + quand(b.t) + " ?\n\nTout ce qui a été fait depuis (réponses des élèves, questions modifiées, réglages) sera remplacé. L'état actuel est d'abord mis de côté : vous pourrez y revenir. À faire quand aucun élève ne joue.", { ok: "Restaurer" }))) return;
        try { const r = await api("/api/prof/sauvegardes/restaurer", { nom: b.nom, source: b.source }); Dialogue.alerte("Sauvegarde restaurée : " + r.eleves + " élève" + (r.eleves > 1 ? "s" : "") + "."); recharger(); } catch (e) { Dialogue.alerte(e.message); }
      } }, "Restaurer"))));
  });
  v.append(cle, el("div", { class: "panneau", style: "margin-top:12px" }, el("h3", {}, "Sauvegardes disponibles"),
    el("p", { class: "aide" }, "Le jeu sauvegarde vos données chaque jour sur ce PC (30 jours gardés), et juste avant toute suppression. Cela protège d'une fausse manœuvre, pas d'une panne du disque : pour ça, il faut la clé."),
    el("p", {}, el("button", { class: "btn", onclick: async () => { await api("/api/prof/sauvegardes/maintenant", {}); toast("Sauvegarde faite."); recharger(); } }, "Sauvegarder maintenant sur ce PC")),
    s.liste.length ? el("div", { class: "table-defile" }, t) : el("p", { class: "aide-mini" }, "Aucune pour l'instant : la première se fait dès qu'il y a un élève."),
    el("p", { class: "aide-mini" }, "Dossier : ", el("code", {}, s.dossier))));
}
