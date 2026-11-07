import ipaddress

from django.conf import settings


def _networks(values):
    networks = []
    for value in values:
        try:
            networks.append(ipaddress.ip_network(value, strict=False))
        except ValueError:
            continue
    return networks


def _is_trusted(address, networks):
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return False
    return any(ip in network for network in networks)


class TrustedProxyMiddleware:
    """Remplace REMOTE_ADDR par l'IP réelle du client, uniquement derrière un proxy de confiance.

    X-Forwarded-For n'est lu que si la connexion vient d'un proxy listé dans
    TRUSTED_PROXIES. La liste est parcourue de droite à gauche en ignorant nos
    propres proxys : la première adresse inconnue est celle du client. Un visiteur
    qui forge X-Forwarded-For directement ne peut donc pas changer d'identité
    (limitation anti-spam, verrouillage des connexions).
    """

    def __init__(self, get_response):
        self.get_response = get_response
        self.networks = _networks(settings.TRUSTED_PROXIES)

    def __call__(self, request):
        remote = request.META.get("REMOTE_ADDR", "")
        forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
        if self.networks and forwarded and _is_trusted(remote, self.networks):
            client = remote
            for hop in reversed([h.strip() for h in forwarded.split(",") if h.strip()]):
                client = hop
                if not _is_trusted(hop, self.networks):
                    break
            try:
                ipaddress.ip_address(client)
                request.META["REMOTE_ADDR"] = client
            except ValueError:
                pass  # en-tête invalide : on garde l'adresse du proxy
        return self.get_response(request)
