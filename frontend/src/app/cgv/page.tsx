import type { Metadata } from "next";
import Link from "next/link";

import { LegalPage, LegalValue } from "@/components/LegalPage";
import { LEGAL, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Conditions générales de vente",
  description: `Conditions générales de vente de ${SITE_NAME} : commande, prix en dirhams, paiement à la livraison, livraison gratuite, rétractation et garantie.`,
  alternates: { canonical: "/cgv" },
};

/** Coordonnées de contact pour les démarches (rétractation, réclamation), si configurées. */
function ContactLine() {
  return (
    <>
      par e-mail (<LegalValue field={LEGAL.email} />) ou par téléphone (<LegalValue field={LEGAL.phone} />)
    </>
  );
}

export default function CgvPage() {
  return (
    <LegalPage
      title="Conditions générales de vente"
      description="Les règles qui encadrent vos achats sur notre site : commande, paiement à la livraison, livraison, retours et garanties."
      current="/cgv"
      sections={[
        {
          id: "objet",
          title: "Objet et champ d'application",
          content: (
            <>
              <p>
                Les présentes conditions générales de vente (CGV) régissent les ventes de matériel d&apos;encaissement et
                d&apos;accessoires conclues sur le site {SITE_NAME} entre <strong><LegalValue field={LEGAL.company} /></strong>{" "}
                (ci-après « le Vendeur ») et toute personne passant commande (ci-après « le Client »), qu&apos;il s&apos;agisse
                d&apos;un consommateur ou d&apos;un professionnel.
              </p>
              <p>
                Elles sont établies conformément à la loi n° 31-08 édictant des mesures de protection du consommateur et à la loi
                n° 53-05 relative à l&apos;échange électronique de données juridiques. Toute commande implique l&apos;acceptation des
                présentes CGV, accessibles à tout moment sur le site.
              </p>
            </>
          ),
        },
        {
          id: "produits",
          title: "Produits",
          content: (
            <p>
              Les caractéristiques essentielles des produits (description, caractéristiques techniques, durée de garantie) sont
              présentées sur chaque fiche produit. Les photographies sont non contractuelles. Les offres sont valables dans la limite des
              stocks disponibles, indiqués en temps réel ; un produit en rupture ne peut pas être commandé en ligne mais peut faire
              l&apos;objet d&apos;une <Link href="/devis">demande de devis</Link>.
            </p>
          ),
        },
        {
          id: "prix",
          title: "Prix",
          content: (
            <>
              <p>
                Les prix sont indiqués en <strong>dirhams marocains (MAD), toutes taxes comprises (TTC)</strong>. La livraison est{" "}
                <strong>gratuite partout au Maroc</strong>, quel que soit le montant de la commande.
              </p>
              <p>
                Le prix facturé est celui affiché au moment de la validation de la commande. Le Vendeur peut modifier ses prix à tout
                moment, sans effet sur les commandes déjà enregistrées.
              </p>
            </>
          ),
        },
        {
          id: "commande",
          title: "Commande",
          content: (
            <>
              <p>Pour commander, le Client :</p>
              <ul>
                <li>ajoute les produits souhaités à son panier ;</li>
                <li>vérifie le récapitulatif (produits, quantités, prix, total) ;</li>
                <li>renseigne ses coordonnées et l&apos;adresse de livraison ;</li>
                <li>confirme la commande en cliquant sur « Confirmer la commande ».</li>
              </ul>
              <p>
                Un numéro de commande s&apos;affiche alors, que le Client conserve. Le Vendeur contacte ensuite
                le Client par téléphone pour <strong>confirmer la commande</strong> et convenir de la livraison. Le Vendeur peut
                refuser ou annuler une commande en cas de motif légitime (coordonnées erronées, litige antérieur, indisponibilité),
                le Client en étant alors informé.
              </p>
            </>
          ),
        },
        {
          id: "paiement",
          title: "Paiement",
          content: (
            <p>
              Le paiement s&apos;effectue <strong>à la livraison</strong>, en espèces, au moment de la remise des produits. Aucun
              paiement n&apos;est demandé en ligne. Pour les professionnels, d&apos;autres modalités (virement) peuvent être convenues
              par devis.
            </p>
          ),
        },
        {
          id: "livraison",
          title: "Livraison",
          content: (
            <>
              <p>
                Les produits sont livrés gratuitement à l&apos;adresse indiquée par le Client, partout au Maroc. Le délai de livraison
                est communiqué lors de la confirmation téléphonique de la commande ; à défaut d&apos;indication, la livraison intervient
                dans un délai maximal de 30 jours à compter de la commande, conformément à la loi n° 31-08.
              </p>
              <p>
                À la réception, le Client vérifie l&apos;état des produits. En cas de colis endommagé ou de produit manquant, il le
                signale au livreur et au Vendeur dans les meilleurs délais, <ContactLine />.
              </p>
            </>
          ),
        },
        {
          id: "retractation",
          title: "Droit de rétractation",
          content: (
            <>
              <p>
                Conformément à la loi n° 31-08, le Client consommateur dispose d&apos;un délai de <strong>7 jours</strong> à compter de
                la réception des produits pour exercer son droit de rétractation, sans avoir à justifier de motif ni à payer de
                pénalité, à l&apos;exception, le cas échéant, des frais de retour.
              </p>
              <p>
                Pour l&apos;exercer, le Client informe le Vendeur <ContactLine />, puis retourne les produits complets, dans leur état
                d&apos;origine et leur emballage. Le Vendeur rembourse les sommes versées dans un délai maximal de 15 jours suivant
                l&apos;exercice de ce droit.
              </p>
              <p>
                Ce droit ne s&apos;applique pas aux produits confectionnés selon les spécifications du Client ou nettement
                personnalisés, ni aux logiciels descellés par le Client. Il ne bénéficie pas aux professionnels achetant pour les
                besoins de leur activité.
              </p>
            </>
          ),
        },
        {
          id: "garantie",
          title: "Garanties et service après-vente",
          content: (
            <>
              <p>
                Les produits bénéficient de la garantie légale des défauts de la chose vendue prévue par le Dahir des obligations et
                des contrats et la loi n° 31-08. Ils bénéficient en outre de la <strong>garantie commerciale</strong> dont la durée est
                indiquée sur chaque fiche produit, couvrant les défauts de fabrication et pannes survenant dans des conditions
                normales d&apos;utilisation.
              </p>
              <p>
                La garantie commerciale ne couvre pas les dommages résultant d&apos;une chute, d&apos;un choc, d&apos;une mauvaise
                utilisation, d&apos;une intervention non autorisée ou de l&apos;usure normale des consommables. Pour toute demande de
                SAV, le Client contacte le Vendeur <ContactLine /> en indiquant son numéro de commande.
              </p>
            </>
          ),
        },
        {
          id: "donnees",
          title: "Données personnelles",
          content: (
            <p>
              Les données communiquées lors de la commande sont nécessaires à son traitement et à la livraison. Leur utilisation et vos
              droits sont décrits dans notre <Link href="/confidentialite">politique de confidentialité</Link>.
            </p>
          ),
        },
        {
          id: "litiges",
          title: "Réclamations et litiges",
          content: (
            <p>
              Toute réclamation peut être adressée au Vendeur <ContactLine />. Les présentes CGV sont soumises au droit marocain. À
              défaut de solution amiable, le litige est porté devant les tribunaux compétents de{" "}
              <strong><LegalValue field={LEGAL.court} /></strong>, sous réserve des règles impératives permettant au consommateur de
              saisir le tribunal de son domicile.
            </p>
          ),
        },
      ]}
    />
  );
}
