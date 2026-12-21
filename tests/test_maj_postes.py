"""2.20 : le poste du professeur distribue l'application aux postes élèves (/api/app, AppImage avec reprise)."""
import sys, os, json, threading, urllib.request, urllib.error, shutil, tempfile, hashlib, time
src = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
tmp = tempfile.mkdtemp(); shutil.copytree(src, tmp + "/g", ignore=shutil.ignore_patterns("node_modules", "dist", "distribution", ".git", "tests", "*.zip", "eleves.json", "config.json", "journal.jsonl", "application"))
# une fausse AppImage de 3 Mo
faux = tmp + "/Donjons.AppImage"
contenu = os.urandom(3 * 1024 * 1024 + 123)
open(faux, "wb").write(contenu)
sys.path.insert(0, tmp + "/g"); os.chdir(tmp + "/g")
import serveur as S
from grimoire import maj_postes as M
S.partage.ETAT = S.Etat()
E = S.partage.ETAT
srv = S.ThreadingHTTPServer(("127.0.0.1", 8798), S.Gestionnaire)
threading.Thread(target=srv.serve_forever, daemon=True).start()
B = "http://127.0.0.1:8798"
def call(p, d=None, j=None):
    req = urllib.request.Request(B + p, data=None if d is None else json.dumps(d).encode(), headers={"Content-Type": "application/json", "X-Jeton": j or ""})
    try: return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e: return {"HTTP": e.code, **json.loads(e.read())}
def brut(p, entetes=None):
    req = urllib.request.Request(B + p, headers=entetes or {})
    try:
        r = urllib.request.urlopen(req); return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e: return e.code, dict(e.headers), e.read()
OK = lambda c, m: print(("OK  " if c else "ÉCHEC ") + m)

# sans AppImage (serveur lancé hors de l'application)
os.environ.pop("GRIMOIRE_APPIMAGE", None)
i = call("/api/app")
OK(i["disponible"] is False and i["raison"] == "sans-appimage" and i["version"] == S.VERSION_JEU, "sans AppImage : rien à distribuer")
OK(brut(M.CHEMIN_APP)[0] == 404, "sans AppImage : téléchargement 404")

os.environ["GRIMOIRE_APPIMAGE"] = faux
OK(M.empreinte(attendre=True) == hashlib.sha256(contenu).hexdigest(), "empreinte SHA-256 calculée")
i = call("/api/app")
OK(i["disponible"] and i["taille"] == len(contenu) and i["sha256"] == hashlib.sha256(contenu).hexdigest() and i["chemin"] == M.CHEMIN_APP, "/api/app : version, taille, empreinte")
st, h, corps = brut(M.CHEMIN_APP)
OK(st == 200 and corps == contenu and h.get("Accept-Ranges") == "bytes" and h.get("X-Version") == S.VERSION_JEU, "téléchargement complet identique")
st, h, corps = brut(M.CHEMIN_APP, {"Range": "bytes=1000000-"})
OK(st == 206 and corps == contenu[1000000:] and h.get("Content-Range") == "bytes 1000000-%d/%d" % (len(contenu) - 1, len(contenu)), "reprise (Range) : 206 et la fin du fichier")
st, h, corps = brut(M.CHEMIN_APP, {"Range": "bytes=10-19"})
OK(st == 206 and corps == contenu[10:20], "Range borné")
OK(brut(M.CHEMIN_APP, {"Range": "bytes=%d-" % len(contenu)})[0] == 416, "Range hors fichier : 416")

# deux envois simultanés au plus
M._emprise.acquire(); M._emprise.acquire()
st, h, corps = brut(M.CHEMIN_APP)
OK(st == 503 and h.get("Retry-After") == "20", "troisième poste : 503 + Retry-After")
M._emprise.release(); M._emprise.release()
OK(brut(M.CHEMIN_APP, {"Range": "bytes=0-0"})[0] == 206, "place libérée après les envois")
# un envoi interrompu libère sa place
import socket
s = socket.create_connection(("127.0.0.1", 8798)); s.sendall(("GET %s HTTP/1.1\r\nHost: x\r\n\r\n" % M.CHEMIN_APP).encode()); s.recv(1000); s.close()
for _ in range(50):
    if M._emprise._value == M.ENVOIS_SIMULTANES: break
    time.sleep(0.1)
ok = all(brut(M.CHEMIN_APP, {"Range": "bytes=0-0"})[0] == 206 for _ in range(3))
for _ in range(50):     # le fil du serveur rend sa place juste après le dernier octet envoyé
    if M._emprise._value == M.ENVOIS_SIMULTANES: break
    time.sleep(0.05)
OK(ok and M._emprise._value == M.ENVOIS_SIMULTANES, "transfert coupé par le poste : place rendue")

# tableau des postes (enseignant)
call("/api/app?poste=PC-ELEVE-1&v=2.19.0&etat=telechargement")
call("/api/app?poste=PC-ELEVE-1&v=2.19.0&etat=attente")
call("/api/app?poste=PC<script>&v=2.20.0xx&etat=pirate")
tp = call("/api/prof/connexion", {"mot_de_passe": "grimoire"})["jeton"]
d = call("/api/prof/etat", None, tp)
p = d["postes"][0]
OK(p["poste"] == "PCscript" and p["version"] == "2.20.0" and p["etat"] == "verification", "poste : nom et état assainis")
OK(len(d["postes"]) == 2 and d["postes"][1]["etat"] == "attente" and d["app"]["disponible"], "même PC = une seule ligne, mise à jour ; état de l'application dans le suivi")
OK(call("/api/prof/postes", None, "").get("HTTP") in (401, 404), "pas de route publique supplémentaire")

# l'enseignant coupe la distribution
OK(call("/api/prof/config", {"maj_postes": False}, tp).get("ok"), "réglage maj_postes enregistré")
i = call("/api/app")
OK(not i["disponible"] and i["raison"] == "desactivee", "distribution désactivée")
OK(brut(M.CHEMIN_APP)[0] == 404, "téléchargement refusé une fois désactivée")
call("/api/prof/config", {"maj_postes": True}, tp)
OK(call("/api/app")["disponible"], "réactivée")
# l'AppImage change (nouvelle version posée sur le poste) : nouvelle empreinte
time.sleep(0.01)
contenu2 = contenu[:-1] + b"Z"
open(faux, "wb").write(contenu2)
M.empreinte(attendre=True)
OK(call("/api/app")["sha256"] == hashlib.sha256(contenu2).hexdigest(), "fichier changé : empreinte recalculée")
srv.shutdown()
