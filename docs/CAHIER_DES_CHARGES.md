# Controlla : cahier des charges et état d'avancement

Version du document : V4, avec Open Food Facts côté client (clé `controlla_sandbox_v4`).
Périmètre : prototype interactif "Sandbox" mobile-first (iPhone 393 x 852 px), 100 % côté client, données fictives persistées dans le navigateur.

## Légende des statuts

| Statut | Signification |
|---|---|
| **OK** | Fonctionnel de bout en bout dans le Sandbox (interaction, calcul, persistance). |
| **SIM** | Fonctionne mais avec des données ou un comportement simulés (valeurs fictives, tirage aléatoire, estimation). |
| **API** | Point de branchement identifié dans `src/services/dataAdapter.js` (stub commenté `TODO(API)`), pas encore relié à une vraie source. |
| **TODO** | Non réalisé, à cadrer. |

---

## 1. Vision et principes

Controlla est un centre de commande personnel unique qui regroupe :

1. **Santé** : nutrition, hydratation, activité, sommeil, cœur, poids, sport.
2. **Appareils** : voiture (suivi, bornes), maison (lumières, routines), PC.
3. **Finances** : charges fixes, abonnements, essais gratuits.
4. **Organisation** : agenda, séance du jour, tâches / courses, mails.
5. **Cockpit** : synthèse, personnalisation, connecteurs, outils Sandbox.

Principes directeurs :

- **Mobile d'abord** : prévu pour une main, des zones tactiles d'au moins 44 px, lisible à 393 px.
- **Identité Liquid Glass iOS** : surfaces translucides (flou 14 à 34 px, saturation 180 %), bordure spéculaire en dégradé, ombres diffuses, indicateur de navigation en capsule vitrée.
- **Double thème** : Clair "Porcelain Glass", Sombre "Obsidian Glass", Auto (système), avec contraste vérifié sur les textes secondaires.
- **Typographie** : pile système iOS (-apple-system, SF Pro, Inter), chiffres tabulaires partout.
- **Sandbox maîtrisé** : toutes les données sont centralisées dans `mockData.js`, structurées comme de vraies réponses d'API, et lues via une couche d'abstraction pour brancher plus tard le réel sans toucher à l'interface.
- **Sobriété** : aucune dépendance serveur, aucune erreur console attendue, pas d'emoji dans l'interface.

---

## 2. Architecture technique

### 2.1 Stack

React 19, Vite 8, Tailwind CSS v4 (utilitaires + classes de composants dans `src/index.css`), `lucide-react` pour les icônes. Les graphiques sont en SVG maison (aucune bibliothèque de graphiques).

### 2.2 Structure du code

| Dossier | Rôle |
|---|---|
| `src/data/mockData.js` | Toutes les données initiales (aliments Open Food Facts, santé, entités `light.*` / `sensor.*`, Roole, bornes, finances, sport). Génère les dates relatives à "aujourd'hui". |
| `src/services/dataAdapter.js` | Fonctions asynchrones simulées avec les points de branchement API commentés. |
| `src/context/ControllaContext.jsx` | État global, toutes les actions, persistance `localStorage`, migration défensive. |
| `src/context/UIContext.jsx` | État éphémère : onglet actif, page Santé ouverte, accordéons Appareils, toasts, modale courante, visibilité de la carte minuteur. |
| `src/lib/` | Calculs purs : `health.js` (BMR, budget, macros, score, série), `sport.js`, `finance.js`, `format.js`, `hooks.js`. |
| `src/components/glass/` | Primitives : GlassCard, GlassButton, GlassSheet, GlassSegmentedControl, GlassSlider, GlassSwitch, GlassDialog, GlassAccordion, FloatingTabBar. |
| `src/components/charts/` | Ring, Sparkline, TrendChart (courbe lissée avec scrub), BarChart. |
| `src/components/shell/` | AppShell (cadre iPhone, thème, safe areas), AppHeader, ToastHost, ModalHost, RestEngine. |
| `src/components/tabs/` | Les 5 écrans et leurs sous-sections. |
| `src/components/modals/` | Feuilles modales (ajout d'aliment, profil, pesée, export, RDV, finance, programme, fin de séance, repos, record, repas enregistrés). |

### 2.3 Persistance

- Clé principale : `controlla_sandbox_v4`. Lecture de repli sur `v3`, `v2` puis `v1` (migration douce, ancien objectif converti automatiquement).
- **Fusion défensive** : la forme des valeurs par défaut fait foi ; un champ absent, d'un autre type ou obsolète est remplacé sans erreur. Les connecteurs sont fusionnés par identifiant. Les séries indispensables aux graphiques ne peuvent pas être vides. Un minuteur ou une séance en cours incohérents sont écartés.
- **Remise à zéro quotidienne** : repas, eau, activité, séance Orga et agenda repartent à zéro à chaque nouveau jour ; la veille est ajoutée à l'historique de la série alimentaire si elle contenait au moins un repas.
- Sauvegarde automatique à chaque changement d'état.
- Export JSON de l'état complet depuis le Cockpit.

### 2.4 Coque applicative

| Fonction | Statut |
|---|---|
| Cadre iPhone (Dynamic Island, barre d'état, indicateur d'accueil) sur ordinateur, plein écran sur mobile | OK |
| Bouton hors cadre : afficher / masquer le cadre, basculer Clair / Sombre | OK |
| Header contextuel (date, titre, pastille Sandbox, bascule thème) qui renforce son opacité au scroll | OK |
| Header de sous-page Santé : retour "< Santé" (44 px), titre centré | OK |
| Tab Bar flottante à 5 onglets, capsule vitrée qui coulisse (ressort) | OK |
| Retap sur "Santé" : retour à la vue widgets | OK |
| Bottom Sheets avec poignée, glisser pour fermer, Échap | OK |
| Toasts translucides avec action "Annuler" (5 s) | OK |
| Bannière hors ligne simulée et badges "Cache" | SIM |
| Thème Auto (suit le système en direct) | OK |

---

## 3. Onglet Santé

### 3.1 Accueil : tableau de bord de widgets

| Élément | Contenu | Statut |
|---|---|---|
| En-tête compact | Score de forme (anneau), série de jours, synthèse IA sur 2 lignes maximum | OK |
| Calories & Macros (bannière) | Kcal restantes, barre de progression, aperçu P / G / L, badge série alimentaire | OK |
| Pas | Pas du jour, objectif, pourcentage, barre | OK |
| Sommeil | Durée, score, barre | OK |
| FC repos | BPM au repos, min / max, mini courbe 24 h | OK |
| Eau | Total, objectif, bouton + 1 verre | OK |
| Sport (bannière) | Séances sur 7 jours, dernière séance, pastille "En cours" ou volume | OK |
| Poids & Balance (bannière) | Dernier poids, variation 7 jours, mini courbe 30 jours | OK |
| Bouton flottant "+ Repas" | Ouvre la feuille d'ajout | OK |

Chaque widget (sauf Eau) porte un chevron et ouvre une sous-page avec transition de type push iOS et retour en haut automatique.

### 3.2 Score de forme et analyse IA

- **Score (0 à 100)** : moyenne pondérée de sommeil (35 %), sommeil profond (15 %), FC repos (15 %), pas (15 %), protéines (10 %), hydratation (10 %). Libellés : Excellente (80 et +), Bonne, Modérée, Faible. **OK**
- **Analyse du jour** : règles dynamiques selon l'état réel : séance validée ou enregistrée, protéines sous 60 %, sommeil profond sous 15 %, budget dépassé, hydratation sous 50 %. **OK** (règles, pas de vrai modèle d'IA ; **API** possible).

### 3.3 Page Calories & Macros

| Fonction | Statut |
|---|---|
| Sélecteur Restant / Consommé, anneau vert ou corail selon l'équilibre | OK |
| Formule transparente : (BMR + Actives + Ajustement) − Mangées, recalculée en direct | OK |
| Calories actives = montre + séance Orga validée + séances Sport créditées du jour | OK |
| 3 barres P / G / L avec dépassement signalé (rayures corail) | OK |
| Hydratation : boutons − / + de 250 ml (52 px), raccourcis −250 / +250 / +500 ml, plancher à 0, "Réinitialiser" avec annulation 5 s, objectif = 33 ml par kg | OK |
| Série alimentaire : jours consécutifs avec au moins 1 repas, meilleure série, bandeau Lun à Dim, message selon l'état du jour | OK |
| Journal des repas en 4 accordéons (sous-total kcal, nombre d'aliments) | OK |
| Par aliment : quantité − / +, déplacer vers un autre repas, supprimer avec "Annuler" 5 s | OK |
| Étoile "Enregistrer en favori" sur l'en-tête de chaque repas non vide | OK |
| Bouton "Scanner / Ajouter" | OK |

### 3.4 Feuille "Scanner / Ajouter" (4 onglets)

| Onglet | Contenu | Statut |
|---|---|---|
| Scanner | Caméra activée sur demande, saisie du code, recherche texte, fiche et portion ajustable | OK (Open Food Facts) |
| Manuel | Nom, kcal (auto si vide), P / G / L, repas | OK |
| IA texte | Phrase libre ("180g de riz cuit et 150g de poulet"), reconnaissance par mots-clés (28 aliments), liste modifiable avant ajout | SIM (**API** LLM / base nutritionnelle) |
| Mes repas | Repas enregistrés (voir 3.5) | OK |

### 3.5 Repas enregistrés

- 3 exemples : Bol Skyr & Avoine, Poulet Riz Brocoli, Omelette Tartines. **OK**
- Tap : ajustement des quantités seules (− / +, saisie, multiplicateurs ×0,5 / ×1 / ×1,5 / ×2), totaux kcal et P / G / L en direct, choix du repas, ajout au journal (met à jour la série et les compteurs). **OK**
- CRUD complet : créer (catalogue Sandbox de 30 ingrédients ou saisie manuelle en g / ml / unité), modifier, dupliquer, supprimer avec annulation. **OK**

### 3.6 Profil et objectifs

- Champs : poids, taille, âge, sexe (formule de Mifflin-St Jeor pour le BMR). **OK**
- Mode : Sèche, Maintien (ajustement 0), Prise de masse. **OK**
- Ampleur réglable **par kcal / jour** (Sèche 100 à 750, PDM 100 à 500) ou **par kg / semaine** (Sèche 0,10 à 0,75, PDM 0,10 à 0,45, pas de 0,05), synchronisés en temps réel (1 kg = 7 700 kcal, soit 1 100 kcal/jour par kg/semaine). **OK**
- Qualificatif du rythme ("modéré", "soutenu"), avertissement sous 1 500 kcal (homme) / 1 200 kcal (femme) ou rythme très soutenu. **OK**
- Poids cible facultatif avec estimation indicative du délai. **OK**
- Calcul affiché : BMR + Actives ± Ajustement = cible du jour ; macros visées (protéines 1,7 à 2 g/kg selon le mode, lipides 0,9 g/kg, glucides au reste). **OK**
- Tout se répercute immédiatement sur le widget d'accueil, la page Calories et l'analyse IA. **OK**

### 3.7 Pas

Progression et anneau, distance estimée (foulée = 41,5 % de la taille), dépense estimée, répartition horaire (barres tactiles), historique 7 jours avec ligne d'objectif, réglage de l'objectif (curseur 4 000 à 20 000 et préréglages). **OK**
Les pas par heure sont **SIM** (profil de marche normalisé jusqu'à l'heure courante). Source réelle : **API** Health Connect / Apple Santé.

### 3.8 Sommeil

Durée, score, barre des 4 phases interactive (Profond, Léger, Paradoxal, Éveillé) avec durée et pourcentage exacts, analyse courte, historique 7 jours avec ligne d'objectif. **OK** sur données fictives ; **API** pour la montre Apple Watch SE 3.

### 3.9 Fréquence cardiaque

Courbe 24 h avec lecture au toucher, min / moyenne / max, tendance du BPM au repos sur 7 jours, zones cardiaques (FC max = 220 − âge), variation nocturne de température au poignet. **OK** sur données fictives ; **API** montre.

### 3.10 Poids et tendances

- "+ Pesée" (met à jour la courbe et le BMR), badge "Balance connectée" ou "Manuel", variation 7 jours. **OK**
- Courbe lissée avec zone translucide, filtres 7J / 30J / 90J, métriques Poids, Masse grasse, Balance calorique (dernier point = balance du jour en direct). **OK**
- Source réelle (balance Bluetooth) : **API**.

### 3.11 Sport (V1 simple)

| Fonction | Statut |
|---|---|
| **Mes programmes** : cartes compactes, bouton "Démarrer", modifier, dupliquer, supprimer (annulation 5 s). 4 exemples : Haut du corps, Bas du corps, Full Body rapide, Sortie course | OK |
| Éditeur de programme : exercices ordonnés (liste courte ou saisie libre), séries, reps cibles, charge indicative, repos par défaut | OK |
| Séance libre (sans modèle) | OK |
| **Séance en cours** : aucun chronomètre global ; en-tête avec "4 / 12 séries", barre de progression, "Terminer" ; séries cochables (48 px), reps − / + et saisie, charge discrète, + / − série, + / retrait d'exercice ; modèle Course (distance, durée facultative, sensation) ; abandon avec confirmation ; séance conservée au rechargement | OK |
| **Fin de séance** : résumé (séries faites / prévues, répétitions), durée montre facultative, sauvegarde dans l'historique (cochée), "Enregistrer dans le modèle" si modifié, envoi des kcal à Santé | OK |
| **Minuteur de repos** (seul minuteur) : 30 / 45 / 60 / 120 / 180 s, durée perso (− / + 5 s, saisie), durée favorite, "Auto au cochage", anneau + temps en grand, Pause / Reprendre, −15 s, +15 s, Réinitialiser, Passer | OK |
| Pilule flottante au-dessus de la Tab Bar quand la carte sort de l'écran ; fin de repos : flash, toast, bip optionnel (muet par défaut, repli silencieux) | OK |
| Décompte fiable (heure de fin stockée, résiste au changement d'onglet et au rechargement) | OK |
| **Historique** : 15 dernières séances (date, nom, "10 / 12 séries", durée), "Refaire", suppression avec annulation | OK |
| **Records** : liste minimaliste saisie à la main (ajout / modification) | OK |
| Calories des séances créditées au budget du jour (calcul dérivé : supprimer la séance retire le crédit) | OK |
| Estimation kcal : musculation MET 5 sur la durée saisie ; course environ 1 kcal/kg/km ; 0 si rien n'est renseigné | SIM |
| Sources externes : **API** (Health Connect / Apple Santé / Strava) via `getWorkoutPrograms`, `saveWorkoutProgram`, `logWorkoutSession` | API |

---

## 4. Onglet Appareils (3 accordéons)

Chaque en-tête affiche icône, titre, badge d'état en direct et chevron animé ; ouverture indépendante ou "Tout déplier / Tout replier" ; contenu replié non focusable.

### 4.1 Voiture (sans pilotage à distance)

| Fonction | Statut |
|---|---|
| **Suivi Roole Premium (balise RX)** : source indiquée "Sandbox - transfert direct à vérifier", 4 KPI (distance du mois, économies estimées, CO2, temps au volant), derniers trajets avec "Voir tout / Voir moins" | SIM |
| Hypothèses de calcul modifiables dans `mockData` : 19 g CO2/km, 0,09 €/km d'économie face au thermique | SIM |
| "Ajouter un trajet test" (met à jour les KPI), "Note connecteur" expliquant où brancher un export ou une API | SIM |
| Branchement réel (export CSV / GPX ou API Roole) | API (`getRooleStats`) |
| **Espace Chargemap** : recherche (ville, adresse, réseau), filtres Tout / Disponibles / CCS rapide / 50 kW et + / Favoris, 8 bornes fictives (réseau, distance, puissance, prises libres, tarif au kWh, statut libre / occupé / hors service) | SIM |
| Fiche dépliable (horaires, détail des connecteurs), favoris persistés, "Ouvrir l'itinéraire" (lien Plans + toast Sandbox), "Actualiser" (tirage aléatoire des disponibilités) | SIM |
| Branchement réel (open data IRVE ou API Chargemap) | API (`getChargingStations`) |

### 4.2 Maison

Quatre pièces (Bureau, Salon, Chambre, Cuisine) au format d'entités Home Assistant `light.*` : bascule On / Off, halo chaud et curseur d'intensité (10 à 100 %) quand allumée. Quatre routines Alexa (Mode Travail, Détente, Mode Nuit, Tout éteindre) qui appliquent réellement un état aux 4 pièces, avec toast. **OK** ; commandes réelles : **API** (`sendLightCommand`, Home Assistant).

### 4.3 PC fixe

Statut (Allumé, Veille, Verrouillé), profil Silencieux / Équilibré / Perf, indicateurs CPU, RAM et température GPU avec variation simulée (zéro en veille), Verrouiller / Déverrouiller, Mettre en veille / Réveiller avec transition. **OK** (métriques **SIM**) ; commandes réelles : **API** (`sendPcCommand`).

---

## 5. Onglet Finances

| Fonction | Statut |
|---|---|
| **Synthèse** : total des charges mensuelles (charges fixes + abonnements actifs ramenés au mois), barre "Payé ce mois / Reste", prévision si aucun essai n'est annulé | OK |
| Bandeau d'alerte pour les essais gratuits finissant sous 7 jours (corail sous 3 jours, ambre sous 7), cliquable | OK |
| Bouton "+ Ajouter" (feuille : charge, abonnement, essai ; montant, cycle, jour, mois, catégorie) | OK |
| Sélecteur de vue Tout / Essais / Charges / Abos | OK |
| **Essais gratuits** : date de fin, badge J-x coloré, montant débité après l'essai, "Marquer annulé" (annulable, retire de l'alerte et des prévisions), "Convertir en abonnement" | OK |
| **Loyer & charges fixes** (Loyer, Électricité, Assurances, Internet, Mobile) : montant, jour de prélèvement, bouton "Payé / À venir" qui alimente la barre | OK |
| **Abonnements** (Netflix, Spotify, iCloud, Dropbox, Prime, sport, Roole Premium, etc.) : mensuel ou annuel (équivalent mensuel affiché), prochaine date calculée, Actif / En pause, modifier, supprimer avec annulation 5 s | OK |
| Répartition par catégorie (barre segmentée et légende) | OK |
| Règle : un abonnement est compté "payé" à partir de son jour de prélèvement dans le mois ; une charge fixe se coche à la main ; la case "payé" se réinitialise chaque mois | OK |
| Détection automatique des prélèvements (agrégation bancaire) | API (`getFinanceItems`) |

---

## 6. Onglet Orga

| Fonction | Statut |
|---|---|
| **Agenda du jour** : passé / en cours (avec progression) / à venir, ligne de l'heure actuelle, suppression d'un RDV à venir, "+ RDV rapide" (titre, heure, durée, lieu) | OK |
| Agenda réel (Google / CalDAV) | API |
| **Séance du jour** (Orga) : carte unique qui reflète la séance Sport (programme prévu, séance en cours, séance terminée). Choix du programme prévu et démarrage renvoient vers le Sport, seule source de vérité ; aucune calorie n'est créditée depuis Orga | OK |
| **Tâches / Courses** : sélecteur, filtres Tout / À faire / Fait, ajout inline, priorité Haute, cases animées, suppression avec annulation, compteur | OK |
| **Mails importants** : 4 mails fictifs (Urgent, Facture, RDV, Admin), résumé IA dépliable, "Marquer traité", "Archiver" (annulable), action suggérée qui crée réellement une tâche ou un événement | SIM |
| Boîte mail réelle et résumés IA | API (Gmail) |

---

## 7. Onglet Cockpit

| Fonction | Statut |
|---|---|
| Vue 2 x 2 cliquable : Calories restantes (ouvre la page Calories), Voiture (km du mois et favoris), Tâches restantes, Prochain RDV | OK |
| Bandeau Finances : alerte essai gratuit ou prochaine échéance, reste à prélever | OK |
| Personnalisation : thème Clair / Sombre / Auto ; intensité du verre Subtil / Standard / Intense ; accent Bleu iOS, Émeraude, Indigo, Corail | OK |
| **Connecteurs** | Open Food Facts indique la dernière connexion et le cache, avec actions de test et de vidage. Les autres connecteurs restent simulés. | OK / SIM |
| Bascule "Simuler mode hors ligne" (bannière, badges "Cache", statuts forcés) | SIM |
| Outils Sandbox : "Simuler journée active" (+450 kcal, +4 200 pas), "Exporter l'état (JSON)" (voir, copier, télécharger), "Réinitialiser le Sandbox" (confirmation ; garde les réglages d'apparence) | OK |

---

## 8. Règles de calcul de référence

| Sujet | Règle |
|---|---|
| BMR | 10 x poids + 6,25 x taille − 5 x âge + 5 (homme) ou − 161 (femme) |
| Budget restant | (BMR + calories actives + ajustement) − calories mangées |
| Calories actives | montre + séance Orga validée + séances Sport du jour créditées |
| Ajustement | Sèche négatif, PDM positif, Maintien 0 ; 1 kg = 7 700 kcal |
| Cibles macros | Calcul sur BMR x 1,2 + ajustement (indépendant des calories actives) ; protéines 1,7 / 1,9 / 2,0 g/kg ; lipides 0,9 g/kg |
| Objectif d'eau | 33 ml par kg, arrondi au verre de 250 ml |
| Série alimentaire | Jours consécutifs avec au moins 1 aliment ; aujourd'hui compte dès le premier ajout |
| Équivalent mensuel | Abonnement annuel = montant / 12 |

---

## 9. Matrice d'avancement

| Domaine | Interface | Logique Sandbox | Données persistées | Branchement réel |
|---|---|---|---|---|
| Coque, thèmes, navigation | OK | OK | OK | sans objet |
| Santé : calories, macros, repas | OK | OK | OK | Open Food Facts OK côté client, IA simulée |
| Santé : pas, sommeil, FC, poids | OK | OK | OK | API (montre, balance) |
| Santé : sport V1 (source unique avec Orga) | OK | OK | OK | API (optionnel) |
| Appareils : voiture (Roole, Chargemap) | OK | SIM | OK | API (à vérifier) |
| Appareils : maison, PC | OK | OK / SIM | OK | API (Home Assistant) |
| Finances | OK | OK | OK | API (banque, optionnel) |
| Orga : agenda, tâches | OK | OK | OK | API (calendrier) |
| Orga : mails | OK | SIM | OK | API (Gmail, IA) |
| Cockpit et connecteurs | OK | SIM | OK | API |

---

## 10. Limites et dettes connues

1. ~~Double système de séance~~ : résolu (V4). La séance Orga n'est plus qu'un reflet du Sport (`plannedWorkout` + `sport.active` / `sport.sessions`). La migration convertit une ancienne séance Orga validée en une seule séance Sport créditée.
2. ~~Données de santé statiques~~ : résolu (V4). Sommeil, FC, température au poignet, pas, calories et historiques sont générés de façon déterministe par date (`lib/healthSeed.js`), renouvelés chaque jour. Le changement de jour (`lib/rollover.js`, vérifié chaque minute et au retour sur l'onglet) archive la veille, comble les jours manqués et remet repas, eau et agenda à zéro. Le bouton discret « Simuler le jour suivant » du Cockpit permet de le tester.
3. **Pas d'authentification ni de multi-appareil** : un seul profil, stocké dans le navigateur ; vider le cache efface tout (hors export JSON manuel).
4. **Mode hors ligne** : Open Food Facts utilise le cache et le catalogue local sans requête réseau. Les autres connecteurs restent simulés et aucune action n'est mise en file d'attente.
5. **Estimations simplifiées** : calories de séance (MET fixe), distance des pas (foulée moyenne), CO2 et économies voiture (coefficients fixes).
6. **Records** : saisie manuelle uniquement (la détection automatique a été retirée en V1) ; supprimer une séance ne touche pas aux records.
7. **Tests et accessibilité** : 105 tests unitaires Vitest (`pnpm test`) couvrent les calculs Santé, Sport, Finances et le changement de jour ; pas de test de bout en bout ni d'audit d'accessibilité outillé (contrastes estimés par calcul, zones tactiles et noms accessibles contrôlés dans l'aperçu). Corrigé en V4 : piège de focus et touche Échap dans les feuilles et dialogues, navigation aux flèches dans la barre d'onglets, contrastes semantiques relevés, zones tactiles de 44 px minimum (boutons, interrupteurs, segments), `prefers-reduced-motion`.
8. **Poids du paquet** : réduit en V4 de ~733 ko à ~494 ko (151 ko compressés) grâce au chargement à la demande des onglets Appareils, Finances, Orga, Cockpit, des sous-pages Santé et des feuilles modales (préchargés quand le navigateur est au repos). Le reste est surtout React DOM.
9. **Dates relatives** : les séries de santé sont datées et recalculées au changement de jour ; l'historique alimentaire n'est pas inventé pour les jours d'absence (la série de jours consécutifs se rompt honnêtement).
10. **Source Roole non confirmée** : ce que la balise RX permet réellement d'exporter reste à vérifier avant tout développement.

---

## 11. Suite proposée (à arbitrer)

### Court terme : consolider le Sandbox
- Unifier la séance Orga et les programmes Sport (une seule source de vérité).
- Rendre dynamiques les données de sommeil, cœur et historiques (génération quotidienne cohérente).
- Ajouter un petit jeu de tests sur les calculs purs (`lib/health.js`, `lib/finance.js`, `lib/sport.js`).
- Faire une passe d'accessibilité (libellés, focus, contrastes mesurés).

### Moyen terme : premiers branchements, par ordre de valeur / facilité
1. **Open Food Facts** : recherche par code-barres et texte disponible côté client. Les autres sources restent à brancher.
2. **Calendrier** (Google Agenda / CalDAV) et **Gmail** (lecture seule) : nécessite un petit backend pour l'authentification OAuth.
3. **Home Assistant** (REST) : lumières et PC ; nécessite un accès réseau sécurisé.
4. **Bornes** : fichier open data IRVE (data.gouv.fr), puis éventuellement Chargemap.
5. **Santé** : Health Connect / Apple Santé via une application relais (le navigateur seul ne peut pas lire la montre).
6. **Roole** : confirmer l'existence d'un export ou d'une API avant tout travail.

### Long terme
- Backend léger (stockage, authentification, synchronisation entre appareils).
- Application installable (PWA) avec notifications (fin d'essai gratuit, repas, hydratation).
- Agrégation bancaire pour détecter automatiquement abonnements et prélèvements.
- Assistant IA réel pour l'analyse du jour et le résumé des mails.

### Décisions à prendre
- Quelle source prioritaire à brancher en premier (nutrition, agenda ou maison) ?
- Faut-il un backend (comptes, synchronisation) ou rester 100 % local ?
- Cible finale : site web mobile (PWA) ou application native ?

## Open Food Facts

La feuille Scanner / Ajouter et l’éditeur de repas proposent la recherche Open Food Facts (ODbL). La caméra utilise ZXing, chargé à la demande. Sur iPhone, la caméra nécessite une page HTTPS et l’autorisation de l’utilisateur. La recherche dépend du réseau et les fiches collaboratives peuvent être incomplètes ou incohérentes. Vérifier les valeurs avant ajout.

Les requêtes transmettent uniquement le code-barres ou le texte saisi pour la recherche. Les données du journal et du profil restent locales. Le cache produit est limité à 200 entrées pendant 30 jours et peut être vidé depuis le Cockpit. Le mode hors ligne utilise ce cache et le catalogue Sandbox. La recherche de la feuille nutritionnelle se lance après une courte pause de saisie.

## Recherche et préparation nutritionnelles

La feuille d’ajout ouvre directement Recherche. Les tuiles donnent aussi accès au scanner, à l’analyse texte simulée, aux repas enregistrés et à la saisie manuelle. Le catalogue et la mémoire d’usage filtrent immédiatement. À partir de trois caractères, Open Food Facts est interrogé après 450 ms. Une nouvelle saisie annule la requête précédente. En mode hors ligne, le catalogue et le cache restent disponibles. Les filtres proposent aliments, repas et favoris, puis fréquence, récence, Open Food Facts ou ordre alphabétique. Les ingrédients de Mes repas utilisent la même recherche.

La préparation est enregistrée avec les aliments, les ingrédients et la dernière portion utilisée. Une fiche affiche sa base crue, cuite ou non précisée. Pour les familles reconnues, un changement explicite estime les valeurs pour 100 g selon le rendement de cuisson. Les rendements indicatifs sont de 2,3 pour les pâtes, 2,8 pour le riz, 2,5 pour les céréales et légumineuses sèches, 0,95 pour les pommes de terre à l’eau, 0,75 pour les viandes et 0,80 pour les poissons. Les flocons restent secs par défaut. Leur estimation cuite dépend fortement de l’eau ajoutée. Aucune friture ni matière grasse n’est supposée. Les valeurs d’origine sont conservées pour revenir à la base sans accumuler d’arrondis.

Les féculents et légumineuses emballés d’Open Food Facts sont généralement déclarés secs. Cette base est indiquée avant toute conversion. Pour une base inconnue, l’utilisateur doit préciser l’état des valeurs fournies. Les fiches incomplètes nécessitent une vérification. La mémoire locale conserve au maximum 200 aliments avec leur fréquence, date, quantité et préparation. La migration complète les anciens états sans modifier les quantités ni les valeurs nutritionnelles existantes.

La carte Hydratation se trouve sous le Journal des repas. Son objectif reste calculé à 33 ml/kg et son apport au score de forme est inchangé. La série alimentaire apparaît dans le header Santé et Calories & Macros. Sa pastille ouvre le détail de la semaine et du record. Le jour se valide dès le premier aliment ajouté et revient en attente si tous les aliments du jour sont supprimés.

Les contrastes des couleurs de texte sont vérifiés sur les fonds de référence clairs et sombres par les tests. Les surfaces vitrées et leurs arrière-plans peuvent varier selon le contenu. La vérification visuelle sur appareil reste utile.

## Recherche par enseigne, portions et notation

La recherche accepte les noms de produits, marques et enseignes, avec ou sans accents et au pluriel. Les résultats couvrant tous les mots passent avant les correspondances partielles. À égalité, la fréquence ou la récence d’usage départage les résultats. Les enseignes reconnues et leurs variantes sont configurées dans `src/lib/foodSearch.js`. La recherche utilise le texte Open Food Facts puis, si utile, les filtres de marque et de magasin. Les produits sont dédupliqués par code-barres ou par nom et marque. La fiche et la recherche sont partagées avec l’éditeur Mes repas.

Le cache enrichi utilise une nouvelle version. En mode hors ligne, seuls le catalogue local, les aliments utilisés et les données déjà disponibles localement sont recherchés. Les requêtes sont annulées lors d’une nouvelle saisie et leur fréquence est limitée. Les tags d’enseigne sont incomplets dans la base collaborative. Une recherche peut donc manquer des produits de distributeur.

Les portions rapides proposent 100 g ou 100 ml, une portion déclarée valide, le paquet entier si son poids ou volume est identifiable et la dernière quantité utilisée. Les lots ambigus et les libellés non numériques sont ignorés. La quantité reste modifiable avec un champ et un curseur. Les totaux sont recalculés pour la quantité choisie.

La notation utilise les seuils indicatifs centralisés dans `BADGE_THRESHOLDS`, par 100 g ou 100 ml. Elle distingue transformation, additifs et nutriments. Les alertes précèdent les indications positives. Les données absentes ne produisent aucun badge positif pour le critère concerné. Une fiche suffisamment incomplète porte une indication neutre. La base crue ou cuite est affichée et les seuils sont recalculés lors d’une conversion. Les conversions de cuisson restent des estimations. Les données Open Food Facts sont collaboratives et peuvent être absentes ou erronées. Les badges ne constituent pas un avis médical.


## Scanner et premier démarrage

Le scanner s’ouvre en plein écran et démarre la caméra après autorisation. Le code détecté ouvre la fiche alimentaire. La saisie manuelle reste disponible. Le flash dépend des capacités du navigateur et de la caméra. HTTPS est nécessaire sur téléphone.

Une nouvelle installation démarre avec des données vides. Les informations de profil sont facultatives au démarrage. La démonstration et l’import sont proposés explicitement. Les anciennes données locales restent disponibles pour un import volontaire. Les sauvegardes JSON peuvent être exportées et réimportées depuis le cockpit.

Le stockage actuel reste local à ce navigateur. La gestion de plusieurs profils séparés et la synchronisation entre appareils ne sont pas disponibles dans cette version.


## Apple Watch SE 3 et iPhone

Le connecteur Apple Watch SE 3 utilise actuellement un import JSON local depuis le Cockpit. Il affiche la dernière importation et permet de choisir Auto, Apple Watch ou Estimation. Aucun accès direct à Apple Santé n’est disponible dans le navigateur. La température au poignet représente une variation nocturne en degrés Celsius. Une mesure absente est affichée par « -- ». Le score de sommeil et les phases sont affichés lorsqu’ils sont fournis.

En mode Auto ou Apple Watch, une valeur positive d’énergie active importée pour la date du jour est prioritaire. Les séances ne sont pas ajoutées une seconde fois, sauf si « Ajouter aux kcal du jour » est activé pour une séance. En l’absence de valeur de la montre, ou en mode Estimation, les séances créditées fournissent l’estimation Controlla. Les séances restent visibles dans l’historique.

### Format JSON Apple Santé

Tous les champs sont facultatifs. Sans date, la date locale du jour est utilisée. Les dates futures, valeurs non finies et mesures hors limites sont refusées. Un nouvel import de la même date met à jour les mesures présentes. Les séances sont dédupliquées par date, nom et durée. Le format suivant peut être produit par un Raccourci iOS.

```json
{
  "date": "2026-01-15",
  "steps": 8200,
  "activeKcal": 420,
  "restingHr": 58,
  "hrSamples": [{ "time": "08:00", "bpm": 64 }],
  "sleep": {
    "totalMinutes": 450,
    "deepMinutes": 85,
    "lightMinutes": 260,
    "remMinutes": 105,
    "awakeMinutes": 20,
    "score": 82
  },
  "wristTempDeltaC": 0.1,
  "weightKg": 78,
  "workouts": [
    { "name": "Course", "durationMin": 30, "activeKcal": 260, "distanceKm": 5, "avgCadence": 170, "avgPowerW": 220, "avgStrideLengthM": 0.98 }
  ]
}
```

L’import présente un aperçu avant confirmation. Les données restent dans le stockage local du navigateur et sont incluses dans les sauvegardes JSON Controlla.

### Préparation native

Le manifeste et les métadonnées permettent l’ajout à l’écran d’accueil sur iPhone. Les marges de sécurité sont prises en compte par l’interface et le scanner. Les assets de `dist/` peuvent être servis depuis un hébergement statique. À l’étape Capacitor, créer le projet iOS, intégrer un pont HealthKit et remplacer le stub de `src/services/healthSyncAdapter.js` par la synchronisation native. Le pont et les autorisations iOS restent à réaliser.

Référence matérielle [Apple Watch SE 3](https://www.apple.com/apple-watch-se-3/specs/).


### Import incrémental Apple Santé

Le format version 1 accepte un jour ou une liste de jours, les mesures horaires, les phases de sommeil et les métriques de course facultatives. Les champs vides sont ignorés et les données du même jour sont fusionnées. Le guide de l’import local se trouve dans [health-sync-bridge.md](health-sync-bridge.md). La synchronisation automatique distante n’est pas disponible dans cette version.
