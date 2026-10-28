"""Crée des catégories et produits FICTIFS pour tester le site.

Les marques, prix et caractéristiques sont inventés : ils ne reflètent
aucun tarif commercial réel. Usage : python manage.py seed_demo
"""

from decimal import Decimal
from io import BytesIO

from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.db import transaction
from PIL import Image, ImageDraw, ImageFont

from apps.catalog.models import Category, Product, ProductImage
from apps.inventory.models import StockMovement
from apps.inventory.services import adjust_stock

CATEGORIES = [
    ("Caisses enregistreuses tactiles", "Systèmes de caisse tout-en-un à écran tactile pour commerces et restaurants."),
    ("Terminaux POS", "Terminaux portables et fixes pour l'encaissement et la prise de commande."),
    ("Imprimantes thermiques", "Imprimantes de tickets et d'étiquettes rapides et silencieuses."),
    ("Lecteurs codes-barres", "Scanners filaires, sans fil et de comptoir 1D/2D."),
    ("Tiroirs-caisses", "Tiroirs robustes compatibles avec la plupart des imprimantes de tickets."),
    ("Accessoires et consommables", "Rouleaux thermiques, afficheurs client, supports et câbles."),
]

# (catégorie, nom, sku, marque, prix, ancien prix, stock, vedette, résumé, specs)
PRODUCTS = [
    (0, "Caisse tactile Atlas 15", "DEMO-CT-001", "Atlas Démo", "6900.00", "7500.00", 12, True,
     "Caisse tout-en-un 15,6\" pour restaurants et cafés.",
     {"Écran": "15,6\" tactile capacitif", "Processeur": "Quad-core 2,0 GHz", "Mémoire": "4 Go RAM / 64 Go", "Système": "Android", "Connectique": "USB ×4, Ethernet, Wi-Fi, Bluetooth"}),
    (0, "Caisse tactile Atlas Duo", "DEMO-CT-002", "Atlas Démo", "8900.00", None, 7, True,
     "Double écran : affichage client intégré pour plus de transparence.",
     {"Écran principal": "15,6\" tactile", "Écran client": "10,1\"", "Mémoire": "4 Go RAM / 64 Go", "Système": "Windows 11 IoT", "Imprimante": "Non incluse"}),
    (0, "Caisse compacte Rif 11", "DEMO-CT-003", "Rif Démo", "3900.00", None, 20, False,
     "Format compact idéal pour petits commerces et kiosques.",
     {"Écran": "11,6\" tactile", "Imprimante intégrée": "58 mm", "Mémoire": "2 Go RAM / 16 Go", "Système": "Android"}),
    (1, "Terminal mobile Souss M5", "DEMO-TP-001", "Souss Démo", "2900.00", "3200.00", 15, True,
     "Terminal portable avec imprimante intégrée pour la prise de commande en salle.",
     {"Écran": "5,5\" tactile", "Imprimante": "Thermique 58 mm intégrée", "Batterie": "5000 mAh", "Réseau": "4G, Wi-Fi, Bluetooth", "Lecteur": "Codes-barres 2D"}),
    (1, "Terminal fixe Souss F8", "DEMO-TP-002", "Souss Démo", "4200.00", None, 0, False,
     "Terminal de comptoir robuste pour la grande distribution.",
     {"Écran": "8\" tactile", "Processeur": "Octa-core", "Mémoire": "3 Go RAM / 32 Go", "Lecteur carte": "NFC"}),
    (2, "Imprimante tickets Tensift 80", "DEMO-IT-001", "Tensift Démo", "1450.00", None, 30, True,
     "Imprimante thermique 80 mm rapide avec massicot automatique.",
     {"Largeur papier": "80 mm", "Vitesse": "250 mm/s", "Interfaces": "USB, Ethernet, Série", "Massicot": "Automatique"}),
    (2, "Imprimante étiquettes Tensift L4", "DEMO-IT-002", "Tensift Démo", "1900.00", None, 9, False,
     "Impression d'étiquettes prix et codes-barres jusqu'à 108 mm.",
     {"Largeur max.": "108 mm", "Résolution": "203 dpi", "Interfaces": "USB, Bluetooth", "Technologie": "Thermique directe"}),
    (3, "Scanner sans fil Ziz 2D", "DEMO-LC-001", "Ziz Démo", "890.00", "990.00", 40, True,
     "Lecteur 2D sans fil avec socle de charge, lit aussi les QR codes sur écran.",
     {"Type": "Imageur 2D", "Connexion": "Sans fil 2,4 GHz", "Portée": "Jusqu'à 50 m", "Autonomie": "~ 30 000 lectures"}),
    (3, "Scanner de comptoir Ziz Desk", "DEMO-LC-002", "Ziz Démo", "1100.00", None, 18, False,
     "Lecture omnidirectionnelle mains libres pour caisses à fort débit.",
     {"Type": "Omnidirectionnel 2D", "Connexion": "USB", "Codes": "1D, 2D, QR"}),
    (4, "Tiroir-caisse Draa 41", "DEMO-TC-001", "Draa Démo", "690.00", None, 25, False,
     "Tiroir métallique 5 billets / 8 pièces, ouverture via imprimante.",
     {"Compartiments": "5 billets / 8 pièces", "Ouverture": "RJ11 (imprimante) + clé", "Dimensions": "410 × 415 × 100 mm"}),
    (5, "Rouleaux thermiques 80×80 (lot de 50)", "DEMO-AC-001", "Consommables Démo", "350.00", None, 120, False,
     "Rouleaux sans BPA compatibles avec toutes les imprimantes 80 mm.",
     {"Format": "80 × 80 mm", "Quantité": "50 rouleaux", "Papier": "Thermique sans BPA"}),
    (5, "Afficheur client VFD", "DEMO-AC-002", "Atlas Démo", "590.00", None, 0, False,
     "Afficheur 2 lignes pour montrer le prix au client.",
     {"Affichage": "2 × 20 caractères", "Connexion": "USB", "Hauteur": "Réglable"}),
]

DESCRIPTION = (
    "{name} est un produit de démonstration créé pour tester la boutique. "
    "Il illustre la présentation d'un équipement professionnel : description, "
    "caractéristiques techniques, disponibilité et prix en dirhams. "
    "Les informations affichées sont fictives."
)


# Charte graphique du logo : gris clair, noir et rouge.
BACKGROUND, INK, RED = "#f0f0f2", "#0a0a0a", "#d40006"


def placeholder_image(title):
    img = Image.new("RGB", (800, 800), BACKGROUND)
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((200, 230, 600, 520), radius=28, outline=INK, width=12)
    draw.rectangle((340, 520, 460, 590), fill=INK)
    draw.rounded_rectangle((250, 590, 550, 620), radius=12, fill=RED)
    try:
        font = ImageFont.truetype("arial.ttf", 36)
    except OSError:
        font = ImageFont.load_default()
    draw.text((400, 700), title, fill=INK, font=font, anchor="mm")
    buffer = BytesIO()
    img.save(buffer, format="PNG", optimize=True)
    return ContentFile(buffer.getvalue())


class Command(BaseCommand):
    help = "Crée des catégories et produits de démonstration (idempotent)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--refresh-images", action="store_true",
            help="Régénère les images des produits de démonstration (SKU DEMO-*).",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if options["refresh_images"]:
            for image in ProductImage.objects.filter(product__sku__startswith="DEMO-"):
                image.image.delete(save=False)
                image.delete()
        categories = []
        for position, (name, description) in enumerate(CATEGORIES):
            category, _ = Category.objects.update_or_create(
                name=name, defaults={"description": description, "position": position}
            )
            categories.append(category)

        created = 0
        for cat_idx, name, sku, brand, price, old_price, stock, featured, summary, specs in PRODUCTS:
            category = categories[cat_idx]
            product, is_new = Product.objects.update_or_create(
                sku=sku,
                defaults={
                    "category": category,
                    "name": name,
                    "brand": brand,
                    "price": Decimal(price),
                    "compare_at_price": Decimal(old_price) if old_price else None,
                    "is_featured": featured,
                    "short_description": summary,
                    "description": DESCRIPTION.format(name=name),
                    "specifications": specs,
                },
            )
            if is_new:
                created += 1
                if stock:
                    adjust_stock(product.pk, stock, StockMovement.Reason.RESTOCK, "seed_demo")
            if not product.images.exists():
                image = ProductImage(product=product, alt_text=name)
                image.image.save(f"{product.slug}.png", placeholder_image(brand), save=True)

        self.stdout.write(self.style.SUCCESS(
            f"{len(categories)} catégories, {len(PRODUCTS)} produits ({created} nouveaux)."
        ))
