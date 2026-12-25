# Import Apple Santé dans Controlla

## État actuel

Controlla fonctionne sur GitHub Pages à l’adresse https://mrchocolat25.github.io/Controlla/. L’import JSON est local et manuel. Aucun pont Cloudflare ni synchronisation automatique n’est installé dans cette version. Le navigateur ne lit pas directement Apple Santé.

Dans le Cockpit, ouvrir Apple Watch SE 3 / Apple Santé, choisir un fichier JSON ou coller son contenu, lire l’aperçu puis confirmer. Le bouton Copier le modèle JSON fournit un exemple. Les données restent sur l’appareil.

## Format version 1

Un objet représente un jour. Une enveloppe avec `schemaVersion: 1` et `days` permet plusieurs jours. Exemple

```json
{
  "schemaVersion": 1,
  "source": "Apple Watch SE 3",
  "days": [
    {
      "date": "2026-01-15",
      "steps": 8200,
      "hourlySteps": [{"hour": 8, "steps": 400}],
      "activeKcal": 420,
      "restingHr": 58,
      "hrSamples": [{"time": "08:00", "bpm": 64}],
      "sleep": {"totalMinutes": 450, "deepMinutes": 85, "lightMinutes": 260, "remMinutes": 105, "awakeMinutes": 20, "score": 82},
      "wristTempDeltaC": 0.1,
      "weightKg": 78,
      "workouts": [{"id": "course-exemple", "name": "Course", "durationMin": 30, "distanceKm": 5, "activeKcal": 260, "avgCadence": 170, "strideLengthM": 0.98, "groundContactTimeMs": 250, "verticalOscillationCm": 8, "avgPowerW": 220}]
    }
  ]
}
```

Les champs de mesure sont facultatifs. Une séance demande un nom et une durée. Une date absente prend la date locale du jour. Les heures cardiaques acceptent HH:MM, HH:MM:SS ou une date ISO. Une mesure vide ne supprime pas une mesure précédente. Le sommeil est fusionné champ par champ. Les mesures cardiaques sont regroupées par heure et les séances par identifiant ou date, nom et durée.

## Calories actives

Auto utilise les calories Apple Watch du jour lorsqu’elles sont positives. Les séances ne s’ajoutent alors que si l’option Ajouter aux kcal du jour est activée. Sans valeur montre, Auto utilise les estimations des séances créditées. Apple Watch utilise uniquement la valeur importée, ou zéro si elle manque. Estimation utilise les séances créditées.

Les phases et le score du sommeil, la température au poignet et les mesures cardiaques dépendent des champs réellement fournis. Une durée seule ne permet pas de déduire les phases. Les données détaillées nécessitent un export compatible.

## iPhone

Dans Safari, ouvrir Controlla puis Partager et Sur l’écran d’accueil. Le scanner nécessite HTTPS et l’autorisation caméra. La synchronisation native ou distante reste à intégrer.
