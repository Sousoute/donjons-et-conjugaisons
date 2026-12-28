/* Ce que fait la manette sur chaque écran du jeu (voir manette.js pour le format).
   Aucun raccourci pour fuir un combat : fuir compte comme une défaite, il faut aller chercher le bouton. */
"use strict";
(() => {
  const T = Manette.touche, vu = e => !!e && e.getClientRects().length > 0;
  const clic = s => { const b = $(s); if (vu(b) && !b.disabled) b.click(); };
  const AIDE = T("croix") + " valider · " + T("rond") + " retour";
  let barre = false;      // le cadre est dans la barre du haut du monde

  function modale() {
    const c = $("#modale-contenu");
    if (toucheLecon) return { cle: "lecon", racine: c, depart: [".nav-lecon .btn.principal"], aide: T("l1") + " " + T("r1") + " tourner les pages · " + T("rond") + " fermer",
      boutons: { l1: () => clic(".nav-lecon .btn.secondaire"), r1: () => { if (!$(".nav-lecon .btn.principal").textContent.includes("Fermer")) clic(".nav-lecon .btn.principal"); }, rond: fermerLecon } };
    if (dialogue) {
      const choix = $(".vil-choix", c), question = choix && !$(".bon", choix);
      // une erreur coûte de l'or : aucune réponse n'est encadrée d'office
      return question ? { cle: choix, racine: c, depart: [".vil-choix button:not(:disabled)"], auto: false, aide: "flèches : choisir · " + T("croix") + " répondre · " + T("rond") + " plus tard", boutons: { rond: fermerDialogue } }
        : { cle: choix || $(".vil-bulle", c).firstElementChild, racine: c, depart: [".actions-bas .btn.principal"], aide: T("croix") + " continuer · " + T("rond") + " partir", boutons: { rond: fermerDialogue } };
    }
    const fermer = () => clic("#modale-contenu [data-retour]");
    return { cle: c.firstElementChild, racine: c, depart: [".btn.principal"], aide: AIDE,
      boutons: { rond: fermer, options: () => { if ($(".menu-pause", c)) fermer(); } } };
  }

  function monde() {
    if (!$("#menu-paroles").classList.contains("cache"))
      return { cle: "paroles", racine: $("#menu-paroles"), aide: T("croix") + " dire · " + T("rond") + " fermer", boutons: { rond: ouvrirParoles, carre: ouvrirParoles } };
    if (barre) {
      const sortir = () => { barre = false; };
      return { cle: "barre", racine: [$("#annonce-raid"), $("#raid-mini"), $(".hud nav")], depart: [".btn.principal", "#btn-revision", ".btn"], aide: AIDE,
        boutons: { rond: sortir, options: sortir, l1: sortir, r1: sortir } };
    }
    const ouvrirBarre = () => { barre = true; };
    return { cle: "monde", manche: Monde.diriger, boutons: {
      croix: () => Monde.interagir(), triangle: rendreListeZones, options: ouvrirPause, l1: ouvrirBarre, r1: ouvrirBarre,
      carre: () => clic("#btn-parler"), rond: () => $("#annonce-raid").classList.add("cache") } };
  }

  function combat() {
    if (!$("#retour").classList.contains("cache"))
      return { cle: $("#retour-titre").firstChild, racine: $("#retour"), depart: ["#btn-continuer"], aide: T("croix") + " continuer" };
    const type = C && C.question && C.question.type;
    return { cle: C && C.question, racine: $("#barre-combat"), exclure: ".certitude", auto: false,
      depart: [".choix button:not(:disabled)", ".phrase .cliquable"],
      // △ et □ sont écrits sur les boutons « sûr » et « j'hésite »
      aide: type === "saisie" ? "⌨ Écris ta réponse au clavier, puis " + T("triangle") + " ou " + T("carre")
        : "flèches et " + T("croix") + " : choisir la réponse, puis " + T("triangle") + " ou " + T("carre"),
      boutons: { triangle: () => clic("#btn-sur"), carre: () => clic("#btn-hesite"), l1: () => clic("#btn-competence"), r1: () => clic("#btn-potion") } };
  }

  function connexion() {
    const e = $("#ecran-connexion"), pin = !$("#bloc-pin").classList.contains("cache"), prof = !$("#bloc-prof").classList.contains("cache");
    const eleves = !$("#liste-eleves").classList.contains("cache");
    return { cle: pin ? "pin" : prof ? "prof" : eleves ? "eleves" : "classes", racine: pin ? $("#bloc-pin") : prof ? $("#bloc-prof") : e,
      depart: ["#liste-classes button", "#liste-eleves button"], aide: prof ? "⌨ Écris le mot de passe au clavier · " + AIDE : AIDE,
      boutons: { rond: () => clic(pin ? ".pave [data-k=annuler]" : prof ? "#btn-prof-annuler" : "#btn-changer-classe") } };
  }

  function onglet(d) {
    const l = $$("#onglets-boutique button"), i = l.findIndex(b => b.classList.contains("sel"));
    l[(i + d + l.length) % l.length].click();
  }

  Manette.demarrer(() => {
    if (entreeEnCours) return null;                     // écran noir avant un combat
    const ecran = $(".ecran.actif").id.slice(6);
    if (ecran !== "monde" || !$("#modale").classList.contains("cache")) barre = false;
    if (!$("#modale").classList.contains("cache")) return modale();
    if (ecran === "monde") return monde();
    if (ecran === "combat") return combat();
    if (ecran === "connexion") return connexion();
    const racine = $("#ecran-" + ecran);
    if (ecran === "vestiaire") return { cle: ecran, racine, depart: ["#choix-classe button:not(:disabled)"], aide: AIDE + " · ⌨ le nom s'écrit au clavier", boutons: { rond: () => clic("#btn-vestiaire-retour") } };
    const retour = () => clic("#ecran-" + ecran + " [data-vers=carte]");
    if (ecran === "boutique") return { cle: ecran + ongletBoutique, racine, depart: ["#onglets-boutique .sel"], aide: T("l1") + " " + T("r1") + " onglets · " + AIDE, boutons: { rond: retour, l1: () => onglet(-1), r1: () => onglet(1) } };
    return { cle: ecran, racine, depart: ecran === "carte" ? [".case-monde.choisie"] : null, aide: AIDE, boutons: { rond: retour } };
  });
})();
