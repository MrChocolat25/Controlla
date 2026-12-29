# Pause Santé et audit Finance

## Points d’entrée Santé

La valeur unique se trouve dans src/config/features.js. Quand HEALTH_ENABLED est faux, la navigation ouvre Finances et les entrées Santé sont masquées. Le lecteur distant n’est pas monté. La rotation quotidienne Santé est suspendue afin de conserver les mesures locales jusqu’à la réactivation. Les fichiers, les données et les tests restent en place.

- Navigation et coque : src/context/UIContext.jsx, src/components/glass/FloatingTabBar.jsx, src/components/shell/AppShell.jsx, AppHeader.jsx et ModalHost.jsx.
- Vues : src/components/tabs/HealthTab.jsx et src/components/tabs/health/ (tableau de bord, calories, pas, sommeil, fréquence cardiaque, poids, sport, repas, hydratation).
- Modales : AppleHealthSheet, AddFoodSheet, BarcodeScanner, OffPicker, SavedMeals, ProfileSheet, WeightSheet, StreakSheet, ProgramSheet, FinishWorkoutSheet, RestSheet et RecordSheet dans src/components/modals/.
- Éléments partagés : src/components/health/, src/components/sport/, RestEngine, la carte WorkoutCard d’Organisation, les cartes et connecteurs du Cockpit, les champs Santé et la démonstration de l’accueil.
- État et effets : ControllaContext, RemoteHealthContext, useRest, rollover et migrations. Les services healthSyncAdapter et remoteHealthJson, les fonctions healthImport, health, sport et les fonctions alimentaires sont conservés.
- Les tests existants restent présents. healthFeature.test.js vérifie le masquage des entrées et l’absence de montage du lecteur distant.

## Finance existante

- FinanceTab affiche les charges fixes, abonnements, essais et la répartition par catégorie. SummaryCard montre les charges mensuelles et le montant restant à prélever.
- FinanceSheet crée et modifie les charges, abonnements et essais. RowShell propose modification, suppression et annulation de suppression. Les charges se marquent payées et les abonnements se mettent en pause. TrialsSection permet de marquer un essai annulé ou de le convertir.
- state.finance contient les éléments avec leur type, montant, catégorie, cycle et échéance. ControllaContext gère les actions et la sauvegarde locale de l’état.
- finance.js calcule les équivalents mensuels, échéances, catégories et alertes d’essai. finance.test.js couvre notamment les cycles, dates limites et totaux.
- Limites : absence de journal des revenus et dépenses réels, de distinction prévu/imprévu, de solde disponible, de réserve et d’objectifs d’épargne. Le reste affiché représente des charges à prélever. Les abonnements sont considérés payés selon le jour du mois, y compris les annuels, ce qui ne reflète pas toujours un débit réel. Les formulaires actuels sont centrés sur les charges récurrentes et les essais.

Aucun modèle ni écran Finance supplémentaire n’a été ajouté pendant cette phase.
