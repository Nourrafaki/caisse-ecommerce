from django.db import connection
from django.http import JsonResponse


def health(request):
    """GET /api/health/ — sonde pour Docker et la supervision : application + base de données."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
    except Exception:  # noqa: BLE001 - toute erreur de base = service indisponible
        return JsonResponse({"status": "error", "database": "unavailable"}, status=503)
    return JsonResponse({"status": "ok", "database": "ok"})
