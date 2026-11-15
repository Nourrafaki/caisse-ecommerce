import type { Metadata } from "next";
import Link from "next/link";

import { LegalFacts, LegalPage, LegalValue } from "@/components/LegalPage";
import { IS_AUTO_ENTREPRENEUR, LEGAL, SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Mentions légales",
  description: `Mentions légales du site ${SITE_NAME} : éditeur, hébergeur, propriété intellectuelle et droit applicable.`,
  alternates: { canonical: "/mentions-legales" },
};

export default function MentionsLegalesPage() {
  return (
    <LegalPage
      title="Mentions légales"
      description={`Informations sur l'éditeur et l'hébergeur du site ${SITE_NAME}.`}
      current="/mentions-legales"
      sections={[
        {
          id: "editeur",
          title: "Éditeur du site",
          content: (
            <>
              <p>
                Le site <strong>{SITE_URL.replace(/^https?:\/\//, "")}</strong> (ci-après « le Site ») est édité par :
              </p>
              <LegalFacts
                fields={[
                  LEGAL.company,
                  LEGAL.form,
                  ...(IS_AUTO_ENTREPRENEUR ? [] : [LEGAL.capital]),
                  LEGAL.address,
                  ...(IS_AUTO_ENTREPRENEUR ? [] : [LEGAL.rc]),
                  LEGAL.ice,
                  LEGAL.taxId,
                  LEGAL.patente,
                  LEGAL.phone,
                  LEGAL.email,
                ]}
              />
            </>
          ),
        },
        {
          id: "hebergeur",
          title: "Hébergement",
          content: (
            <>
              <p>Le Site est hébergé par :</p>
              <LegalFacts fields={[LEGAL.hostName, LEGAL.hostAddress]} />
            </>
          ),
        },
        {
          id: "propriete",
          title: "Propriété intellectuelle",
          content: (
            <>
              <p>
                L&apos;ensemble des éléments du Site (textes, logo, charte graphique, photographies, structure) est protégé par la
                législation marocaine relative aux droits d&apos;auteur et aux droits voisins (loi n° 2-00) et par les conventions
                internationales.
              </p>
              <p>
                Toute reproduction, représentation ou adaptation, totale ou partielle, sans l&apos;autorisation écrite préalable de
                l&apos;éditeur est interdite. Les marques et logos des fabricants cités appartiennent à leurs propriétaires respectifs.
              </p>
            </>
          ),
        },
        {
          id: "responsabilite",
          title: "Responsabilité",
          content: (
            <>
              <p>
                L&apos;éditeur s&apos;efforce de fournir des informations exactes et à jour (caractéristiques, prix, disponibilité).
                Des erreurs ou omissions peuvent toutefois survenir ; elles ne sauraient engager sa responsabilité au-delà de ce que
                prévoit la loi. Les photographies des produits sont non contractuelles.
              </p>
              <p>
                Le Site peut être interrompu pour maintenance ou en cas de force majeure. Les liens vers des sites tiers sont fournis à
                titre d&apos;information ; l&apos;éditeur n&apos;est pas responsable de leur contenu.
              </p>
            </>
          ),
        },
        {
          id: "donnees",
          title: "Données personnelles",
          content: (
            <p>
              Le traitement des données personnelles collectées sur le Site est décrit dans notre{" "}
              <Link href="/confidentialite">politique de confidentialité</Link>, établie conformément à la loi n° 09-08 relative à la
              protection des personnes physiques à l&apos;égard du traitement des données à caractère personnel.
            </p>
          ),
        },
        {
          id: "droit",
          title: "Droit applicable",
          content: (
            <p>
              Les présentes mentions sont régies par le droit marocain. En cas de litige, et à défaut de solution amiable, les tribunaux
              compétents de <strong><LegalValue field={LEGAL.court} /></strong> seront saisis, sous réserve des règles impératives
              protégeant le consommateur.
            </p>
          ),
        },
      ]}
    />
  );
}
