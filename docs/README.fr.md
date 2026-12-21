# Peak Guard

[English](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md) · [한국어](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.ko.md) · [简体中文](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.zh.md) · [हिन्दी](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.hi.md) · [Español](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.es.md) · [**Français**](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.fr.md)

Peak Guard vous avertit lorsque le tarif de l’API officielle de DeepSeek double. Par défaut, il affiche un avertissement et laisse passer les appels.

## Installation

Sélectionnez **0disoft/dsh-peak-guard** dans le catalogue des extensions ou exécutez cette commande pour le profil web. Si votre configuration contient `protectCalls`, [migrez ce réglage](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md) au préalable.

```sh
dsh plugin --profile web add github:0disoft/dsh-peak-guard
```

Pour l’application de bureau, remplacez `web` par `desktop`. Redémarrez Harness et actualisez les onglets ouverts.

## Heures pleines

Dans tous les pays, les horaires suivent **l’heure de Pékin (UTC+8), du lundi au vendredi de 9 h à 12 h et de 14 h à 18 h**. Les week-ends, même travaillés, et les jours fériés chinois inscrits au calendrier sont exclus. Le calendrier couvre 2026 et 2027. Les autres années, les appels restent autorisés.

[Tarifs de l’API DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/)

## Paramètres → Peak Guard

En haut de la page, choisissez une langue ou activez la détection automatique. Vous pouvez recevoir un rappel 5, 10 ou 30 minutes avant chaque période.

- **Bloquer les appels au modèle en heures pleines** — Bloque les nouveaux appels aux modèles officiels pour tout le profil de l’hôte. Les appels en cours se poursuivent. Relancez la tâche manuellement à la fin de la période.
- **Verrouiller la saisie en cas de refus** — Verrouille la zone de saisie de cette fenêtre uniquement si l’hôte confirme le refus. Le déverrouillage n’envoie jamais le brouillon.

## Dérogations par session

- **Autoriser cette session** — Autorisez un appel, 5, 15 ou 30 minutes, ou le reste de la période pour la session, le fournisseur et le modèle choisis. **Un message peut déclencher plusieurs appels.** Le tarif reste doublé.
- **Autorisations par session** — Consultez ou révoquez les autorisations de toutes les fenêtres.
- **Plafond partagé dès la prochaine période de pointe** — Toutes les sessions partagent un plafond d’appels autorisés. Il ne limite ni les jetons ni les dépenses. **0 signifie illimité**. Les modifications prennent effet à la période suivante. Le matin et l’après-midi ont chacun leur compteur.
