import type { L } from "./content";

/** Copy for the gallery chapter. Facts come from content.ts; everything here is labels and captions. */
export const chapter = {
  label: { fr: "Chapitre I", en: "Chapter I" } as L<string>,
  title: { fr: "Quatre façons dont un calcul prend forme", en: "Four ways a computation takes shape" } as L<string>,
  sub: {
    fr: "Une ligne croît selon trois règles locales. Les quatre planches suivantes sont construites de la même façon : à partir de règles, calculées en direct dans votre navigateur.",
    en: "A line grows from three local rules. The four plates that follow are built the same way: from rules, computed live in your browser.",
  } as L<string>,
  cue: { fr: "Faites défiler : elle croît", en: "Scroll: it grows" } as L<string>,
  skip: { fr: "Passer au parcours", en: "Skip to the record" } as L<string>,
  rules: {
    fr: ["des ressorts gardent la ligne continue", "chaque nœud repousse ses voisins", "une arête trop longue reçoit un nouveau nœud"],
    en: ["springs keep the line continuous", "every node repels its neighbours", "an edge that grows too long gets a new node"],
  } as L<string[]>,
  plate: { fr: "Planche", en: "Plate" } as L<string>,
  back: { fr: "De retour au parcours", en: "Back to the record" } as L<string>,
  backSub: {
    fr: "Formation, recherche, expérience, bourses : le même travail, présenté sobrement.",
    en: "Education, research, experience, awards: the same work, set down plainly.",
  } as L<string>,
};

export interface PlateCopy {
  id: "math" | "ai" | "db" | "sw";
  roman: string;
  name: L<string>;
  /** honest label for what kind of work this is */
  kind: L<string>;
  text: L<string>;
  /** one sentence, set large: what the figure does */
  stand: L<string>;
  caption: L<string>;
}

export const plates: PlateCopy[] = [
  {
    id: "math", roman: "I",
    name: { fr: "Mathématiques", en: "Mathematics" },
    kind: { fr: "Formation · club de recherche étudiante", en: "Coursework · student research club" },
    text: {
      fr: "Mineure en mathématiques (UdeM), bourse UPIR en mathématiques, théorie des graphes, probabilités et optimisation, fondateur et président de PolyMath.",
      en: "Minor in mathematics (UdeM), UPIR scholarship in mathematics, graph theory, probability and optimization, founder and president of PolyMath.",
    },
    stand: { fr: "Une courbe qui croît selon trois règles locales, découpée en sept couches : le temps empilé en hauteur.", en: "A curve that grows by three local rules, cut into seven layers: time stacked as height." },
    caption: {
      fr: "Sept couches : la même courbe fermée à 120, 220, 380, 640, 1 000, 1 400 et 1 800 nœuds, découpées et empilées. La hauteur est le temps de la simulation. Croissance différentielle d'une ligne (d'après Inconvergent et le Floraform de Nervous System) : calculée ici, pas dessinée.",
      en: "Seven layers: the same closed curve at 120, 220, 380, 640, 1,000, 1,400 and 1,800 nodes, cut and stacked. Height is simulation time. Differential line growth (after Inconvergent and Nervous System's Floraform): computed here, not drawn.",
    },
  },
  {
    id: "ai", roman: "II",
    name: { fr: "Intelligence artificielle", en: "Artificial intelligence" },
    kind: { fr: "Enseignement · communauté · intérêt", en: "Teaching · community · interest" },
    text: {
      fr: "Formateur PolyAI, atelier RAG avec démonstration en direct au GDG, bourse UPIR en intelligence artificielle, PyTorch, TensorFlow, scikit-learn.",
      en: "PolyAI instructor, live RAG workshop at GDG, UPIR scholarship in artificial intelligence, PyTorch, TensorFlow, scikit-learn.",
    },
    stand: { fr: "Cinq petits réseaux apprennent deux spirales. Là où ils divergent, ils doutent ; chaque point laisse une trace.", en: "Five small networks learn two spirals. Where they disagree they are unsure, and every point leaves a trail." },
    caption: {
      fr: "Cinq petits réseaux (2→16→16→2→1, tanh) entraînés en direct sur deux spirales entrelacées. À gauche : la frontière de décision de chaque réseau ; leur dispersion est un désaccord, une mesure simple d'incertitude. À droite : le plongement 2D d'un réseau, tracé pendant l'entraînement. Une démonstration de dynamique d'apprentissage, pas un résultat de recherche.",
      en: "Five small networks (2→16→16→2→1, tanh) trained live on two interleaved spirals. Left: each network's decision boundary; their spread is disagreement, a simple measure of uncertainty. Right: one network's 2-D embedding of every point, traced through training. A demonstration of learning dynamics, not a research result.",
    },
  },
  {
    id: "db", roman: "III",
    name: { fr: "Bases de données", en: "Databases" },
    kind: { fr: "Recherche · enseignement · expérience", en: "Research · teaching · experience" },
    text: {
      fr: "Moteur de requêtes factorisé FFX (C++20), Azure SQL, Prisma, DuckDB, chargé de laboratoire INF3710.",
      en: "FFX factorized query engine (C++20), Azure SQL, Prisma, DuckDB, INF3710 lab instructor.",
    },
    stand: { fr: "Une jointure, dessinée deux fois : chaque tuple intermédiaire, puis seulement les valeurs partagées.", en: "One join, drawn twice: every intermediate tuple, then only the values that are shared." },
    caption: {
      fr: "Une jointure en chaîne R ⋈ S ⋈ T sur des relations générées au hasard (300 lignes chacune). La largeur d'un ruban est le nombre de lignes sur l'arête, compté en exécutant réellement la jointure. À plat : chaque tuple intermédiaire. Factorisé : les valeurs partagées, comptées dans une représentation factorisée. Illustration générique de l'idée ; aucun détail interne de FFX, aucune accélération mesurée.",
      en: "A chain join R ⋈ S ⋈ T over randomly generated relations (300 rows each). Ribbon width is the number of rows on that edge, counted by actually running the join. Flat: every intermediate tuple. Factorised: shared values, counted in a factorised representation. A generic illustration of the idea; no FFX internals, no measured speed-up.",
    },
  },
  {
    id: "sw", roman: "IV",
    name: { fr: "Génie logiciel", en: "Software engineering" },
    kind: { fr: "Expérience professionnelle · enseignement", en: "Professional experience · teaching" },
    text: {
      fr: "Développeur full-stack chez Axians Canada (architecture microservices, Azure SQL, CI/CD, SSO Entra ID) ; chargé de laboratoire en conception logicielle.",
      en: "Full-stack developer at Axians Canada (microservices architecture, Azure SQL, CI/CD, SSO Entra ID); lab instructor in software design.",
    },
    stand: { fr: "Mettez un service hors service. Le trafic trouve un autre chemin, jusqu’à ce qu’il n’en trouve plus.", en: "Take a service down. The traffic finds another way, until there is none." },
    caption: {
      fr: "Un chemin de requête générique (passerelle → A → B → stockage) simulé par des files d'attente. Cliquez un nœud pour le mettre hors service : le trafic se redirige, les files se remplissent, des requêtes sont perdues. Illustration du motif, pas un schéma du système d'un employeur.",
      en: "A generic request path (gateway → A → B → store) simulated as queues. Click a node to take it down: traffic re-routes, queues fill, requests drop. An illustration of the pattern, not a diagram of any employer's system.",
    },
  },
];
