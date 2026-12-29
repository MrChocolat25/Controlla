# Budget mensuel

La vue Finances contient un budget mensuel local et conserve les anciennes charges dans une section séparée. Les deux ensembles ne sont pas additionnés.

## Chargement

Choisir le mois dans Finances, puis Importer un budget JSON. Sélectionner un fichier local et confirmer. Un modèle applique ses lignes à partir du mois choisi. Une sauvegarde complète remplace le budget et son historique après confirmation. Le bouton Exporter le budget télécharge une sauvegarde complète.

Le fichier personnel doit rester hors du dépôt. Le format de modèle contient schemaVersion, currency et lines. Chaque ligne contient id, kind, name, category, amountCents, frequency, day, month, active et showProvision. Les types sont income, fixed, envelope et annual. Les montants sont des centimes entiers. Le jour et le mois peuvent être null. Une charge annuelle peut avoir un montant null.

## Mise à jour

Une modification peut viser le mois sélectionné ou la base à partir de ce mois. Les révisions déjà créées pour des mois ultérieurs restent inchangées. Les dépenses réelles d’une enveloppe se saisissent dans cette enveloppe. Les dépenses ponctuelles et imprévues se saisissent séparément.

Le reste prévisionnel correspond aux revenus attendus moins les charges fixes, le maximum entre plafond et dépenses réelles pour chaque enveloppe, puis les dépenses hors enveloppe. Les charges payées restent comprises une seule fois dans les charges fixes. Les provisions annuelles sont indicatives et exclues du total mensuel. La répartition réserve, épargne et loisirs est facultative.
