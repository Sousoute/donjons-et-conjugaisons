"""Réseau local : adresses de ce poste et réponse aux postes qui cherchent le serveur."""
import json
import socket

from .config import PORT_DECOUVERTE

def ip_locales():
    ips = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ips.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ips.add(info[4][0])
    except OSError:
        pass
    return sorted(i for i in ips if not i.startswith("127.")) or ["127.0.0.1"]


def repondeur_decouverte(port):
    """Répond aux postes élèves qui cherchent le serveur sur le réseau local (diffusion UDP)."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        s.bind(("0.0.0.0", PORT_DECOUVERTE))
    except OSError as ex:
        print("  (découverte automatique indisponible : %s)" % ex)
        return
    nom = socket.gethostname()
    while True:
        try:
            data, adr = s.recvfrom(256)
            if data.strip() == b"GRIMOIRE?":
                s.sendto(json.dumps({"grimoire": 1, "port": port, "nom": nom}).encode(), adr)
        except OSError:
            pass
