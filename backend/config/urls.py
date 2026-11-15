from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from .health import health

admin.site.site_header = "Leader Caisse — Administration"
admin.site.site_title = "Leader Caisse"
admin.site.index_title = "Gestion de la boutique"
admin.site.site_url = settings.SITE_URL  # « Voir le site » ouvre la boutique (Next.js), pas l'API

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/", include("apps.orders.urls")),
    path("api/", include("apps.catalog.urls")),
    path("api/", include("apps.quotes.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
