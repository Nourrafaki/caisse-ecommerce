import type { Metadata } from "next";

import { LegalPage, LegalValue } from "@/components/LegalPage";
import { LEGAL, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Confidentialité et cookies",
  description: `Politique de confidentialité de ${SITE_NAME} : données collectées, finalités, durée de conservation et vos droits (loi n° 09-08).`,
  alternates: { canonical: "/confidentialite" },
};

export default function ConfidentialitePage() {
  return (
    <LegalPage
      title="Confidentialité et cookies"
      description="Quelles données nous collectons, pourquoi, combien de temps nous les gardons et comment exercer vos droits."
      current="/confidentialite"
      sections={[
        {
          id: "responsable",
          title: "Responsable du traitement",
          content: (
            <>
              <p>
                Les données personnelles collectées sur le site {SITE_NAME} sont traitées par{" "}
                <strong><LegalValue field={LEGAL.company} /></strong>, <LegalValue field={LEGAL.address} />, conformément à la loi
                n° 09-08 relative à la protection des personnes physiques à l&apos;égard du traitement des données à caractère
                personnel.
              </p>
              <p>
                Déclaration auprès de la Commission nationale de contrôle de la protection des données à caractère personnel (CNDP) :{" "}
                <strong><LegalValue field={LEGAL.cndp} /></strong>.
              </p>
            </>
          ),
        },
        {
          id: "donnees",
          title: "Données collectées",
          content: (
            <>
              <p>Nous collectons uniquement les données que vous nous transmettez :</p>
              <ul>
                <li>
                  <strong>lors d&apos;une commande</strong> : nom, prénom, société (facultatif), téléphone, e-mail, adresse de
                  livraison, note éventuelle et contenu de la commande ;
                </li>
                <li>
                  <strong>lors d&apos;une demande de devis</strong> : nom, société (facultatif), téléphone, e-mail, ville, type
                  d&apos;activité, produit et quantité souhaités, description de votre besoin.
                </li>
              </ul>
              <p>Aucun paiement n&apos;est effectué en ligne : nous ne collectons aucune donnée bancaire.</p>
            </>
          ),
        },
        {
          id: "finalites",
          title: "Utilisation de vos données",
          content: (
            <>
              <p>Vos données servent exclusivement à :</p>
              <ul>
                <li>traiter, confirmer (par téléphone) et livrer vos commandes ;</li>
                <li>répondre à vos demandes de devis ;</li>
                <li>assurer le service après-vente et la garantie ;</li>
                <li>respecter nos obligations légales, comptables et fiscales.</li>
              </ul>
              <p>
                Elles ne sont ni vendues, ni louées, ni utilisées à des fins publicitaires. Elles sont accessibles à notre équipe et,
                pour la seule exécution de la livraison, au transporteur. Nos prestataires techniques (hébergement, envoi des
                e-mails) n&apos;y accèdent que dans la mesure nécessaire à leur mission.
              </p>
            </>
          ),
        },
        {
          id: "conservation",
          title: "Durée de conservation",
          content: (
            <ul>
              <li>
                <strong>Commandes</strong> : pendant la durée légale de conservation des documents commerciaux et comptables.
              </li>
              <li>
                <strong>Demandes de devis sans suite</strong> : 3 ans à compter du dernier contact, puis suppression.
              </li>
            </ul>
          ),
        },
        {
          id: "droits",
          title: "Vos droits",
          content: (
            <>
              <p>
                Conformément à la loi n° 09-08, vous disposez d&apos;un droit d&apos;accès, de rectification et d&apos;opposition,
                pour des motifs légitimes, au traitement de vos données. Pour l&apos;exercer, écrivez-nous à{" "}
                <strong><LegalValue field={LEGAL.email} /></strong> en précisant votre demande ; nous vous répondons dans les meilleurs
                délais.
              </p>
              <p>
                Vous pouvez également adresser une réclamation à la CNDP (<a href="https://www.cndp.ma" rel="noopener" target="_blank">www.cndp.ma</a>).
              </p>
            </>
          ),
        },
        {
          id: "securite",
          title: "Sécurité",
          content: (
            <p>
              Le site est accessible en connexion chiffrée (HTTPS). L&apos;accès aux données est réservé aux personnes habilitées,
              protégé par mot de passe et limité contre les tentatives répétées. Si vos données devaient être hébergées hors du Maroc,
              ce transfert se ferait dans le respect des conditions prévues par la loi n° 09-08.
            </p>
          ),
        },
        {
          id: "cookies",
          title: "Cookies et stockage local",
          content: (
            <>
              <p>
                Le site <strong>n&apos;utilise aucun cookie publicitaire ni de mesure d&apos;audience</strong>. Votre panier est
                enregistré uniquement dans votre navigateur (stockage local), pour le retrouver lors de votre prochaine visite ; il
                n&apos;est pas transmis tant que vous ne passez pas commande. Vous pouvez l&apos;effacer à tout moment en vidant les
                données de navigation.
              </p>
              <p>Seul l&apos;espace d&apos;administration, réservé à notre équipe, utilise des cookies techniques de connexion.</p>
            </>
          ),
        },
      ]}
    />
  );
}
