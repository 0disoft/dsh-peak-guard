# Peak Guard

[English](https://github.com/0disoft/dsh-peak-guard/blob/main/README.md) · [한국어](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.ko.md) · [简体中文](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.zh.md) · [हिन्दी](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.hi.md) · [Español](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.es.md) · [**Français**](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/README.fr.md)

Extension DeepSeek Harness (`@0disoft/dsh-peak-guard`) qui calcule localement les heures pleines de l’API officielle DeepSeek et bloque en option les nouveaux appels au modèle pendant les plages facturées 2×. Par défaut (`observe`), elle affiche un avertissement et laisse passer les appels.

## Installation

Sélectionnez **0disoft/dsh-peak-guard** dans le catalogue des extensions ou installez via la CLI :

```sh
dsh plugin --profile web add github:0disoft/dsh-peak-guard
```

Avant d’utiliser la CLI pour Desktop, ouvrez Harness Desktop une fois pour initialiser le profil, puis quittez complètement l’application. Remplacez `web` par `desktop` pour le profil bureau. Redémarrez Harness et actualisez les onglets ouverts. Les paquets précompilés sont inclus ; aucune approbation de script de build n’est requise.

Si le profil définit l’ancienne clé `protectCalls`, [migrez ce réglage](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md) avant d’installer.

Pour désinstaller :

```sh
dsh plugin --profile web remove @0disoft/dsh-peak-guard
```

Redémarrez Harness après la suppression.

## Horaires et périmètre

- **Heures pleines :** Du lundi au vendredi, **09:00–12:00** et **14:00–18:00**, heure de Pékin (`UTC+8`).
- **DeepSeek API · Heures creuses :** Week-ends (y compris les jours travaillés de rattrapage) et jours fériés chinois inscrits dans `data/holidays/`.
- **DeepSeek API · Couverture du calendrier :** `2026` et `2027`. En dehors de ces années, les alertes et le blocage sont désactivés et les appels passent.
- **Référence :** [Tarifs de l’API DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/).
- **Routes contrôlées :** `deepseek-official` et `deepseek-account` ciblant `https://api.deepseek.com/anthropic`.
- **[Command Code · DeepSeek V4.1 Flash 1214](https://commandcode.ai/models/deepseek-v4-1-flash-1214)** — `commandcode` / `deepseek/deepseek-v4.1-flash`. Seul ce couple fournisseur et modèle est couvert. Les mêmes plages s’appliquent du lundi au vendredi, y compris les jours fériés chinois en semaine, faute d’exception publiée. Le plafond est partagé avec les routes officielles.
- **[Alibaba Cloud Model Studio](https://www.alibabacloud.com/help/en/model-studio/model-pricing)** — Identifiants protégés · `alibaba`, `alibaba-cn` / `deepseek-v4.1-flash`, `deepseek-v4.1-flash-1214`, `deepseek-v4.1-flash-1017`. Les modèles Flash concernés sur Alibaba Cloud Model Studio suivent ces horaires. Le tarif dépend de la fin de la réponse et peut augmenter pendant un appel. Comme chez DeepSeek, les week-ends et jours fériés chinois sont exclus.

### Rappels facultatifs · DeepSeek V4.1 Flash

Désactivés par défaut. Activez chaque fournisseur dans Paramètres → Peak Guard. Seuls les identifiants exacts sont reconnus. Aucune majoration commune confirmée pour ces fournisseurs. Les horaires officiels de DeepSeek servent de repère, sans blocage de la saisie ni des appels.

- [OpenCode Zen](https://opencode.ai/console/models) (`opencode`) · [Go](https://opencode.ai/docs/console/go/) (`opencode-go`)
- [OpenRouter](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1214) (`openrouter`)
- [Vercel AI Gateway](https://vercel.com/ai-gateway/models/deepseek/deepseek-v4.1-flash-1214) (`vercel`)
- [DeepInfra](https://deepinfra.com/deepseek-ai/DeepSeek-V4.1-Flash-1214) (`deepinfra`)

[Identifiants protégés](https://github.com/0disoft/dsh-peak-guard/blob/main/src/shared/catalog.ts)

Le plafond commun est renouvelé à chaque plage du matin et de l’après-midi en semaine, à l’heure de Pékin. Seuls les appels autorisés pendant les heures pleines du fournisseur sont décomptés. La compilation indique les dates de vérification du calendrier et les années manquantes.

## Paramètres

Ouvrez **Paramètres → Peak Guard**.

Sélectionnez le statut près de la zone de saisie (ou **Peak Guard** si aucun statut ne s’affiche) pour consulter le fournisseur, le modèle, la décision de l’hôte et vos réglages. Cette consultation n’envoie aucun message et n’autorise aucun appel. Les routes de même tarif et de même horaire sont regroupées. L’aperçu local ne confirme pas la protection.
Hors ligne, vous pouvez comparer les horaires de Command Code avec le calendrier des jours fériés chinois. Le blocage des appels ne peut pas être confirmé.

| Paramètre | Options | Défaut | Portée |
| --- | --- | --- | --- |
| **Langue** | `Auto`, `한국어`, `EN`, `简体中文`, `हिन्दी`, `Español`, `Français` | `Auto` | Origine du navigateur |
| **Protection de la saisie** | `Avertir`, `Verrouiller la saisie en cas de refus`, `Désactiver les rappels` | `Avertir` | Origine du navigateur |
| **Alerte préalable** | `Désactivé`, `5`, `10`, `30` min avant | `Désactivé` | Origine du navigateur |
| **Bloquer les appels au modèle en heures pleines** | Activé (`enforce`) / Désactivé (`observe`) | Désactivé (`observe`) | Profil de l’hôte |

- **Bloquer les appels au modèle en heures pleines** interrompt les nouveaux appels aux modèles protégés sur tout le profil, y compris les sous-tâches et automatisations. Les appels en cours se poursuivent ; relancez les tâches manuellement à la fin de la période. Les erreurs de refus (`PEAK_GUARD_BLOCKED`) utilisent la langue d’exécution de l’hôte avec l’heure de fin en UTC.
- **Verrouiller la saisie en cas de refus** verrouille la zone de saisie de la fenêtre active uniquement lorsque l’hôte confirme un refus. Le déverrouillage n’envoie jamais le brouillon. Les préférences du navigateur n’activent jamais le blocage global du profil.
- **Désactiver les rappels** masque les badges de rappel sans supprimer les refus confirmés par l’hôte.
- **Auto** suit la langue de Harness, se rabat sur celle du navigateur si Harness utilise l’anglais faute de pack correspondant, puis sur l’anglais.

## Planifier une tâche

Dans Paramètres → Peak Guard, choisissez le fournisseur, le début en heure locale et une durée de 1 à 1 440 minutes. L’aperçu indique le premier chevauchement, les minutes en pointe et le premier créneau continu en heures creuses dans les 14 jours. Le calcul local ne planifie aucune tâche, ne consomme aucun quota et ne modifie aucune autorisation.

La durée en pointe ne détermine pas la facture. Alibaba Cloud applique le tarif de pointe si la réponse se termine au début de la pointe, même sans chevauchement. Pour les fournisseurs avec rappels seuls, les horaires de DeepSeek servent de référence.

## Dérogations par session

Disponibles en mode `enforce` pendant les heures pleines pour le propriétaire authentifié du profil sur un hôte accessible en écriture.

- **Autoriser cette session** — Autorise la session active, le fournisseur et le modèle sélectionnés pour **Prochain appel au modèle uniquement** (`once`), `5`, `15` ou `30` minutes, ou jusqu’à la fin de la période en cours.
  - Les appels autorisés peuvent toujours être facturés 2×. Un message peut déclencher plusieurs appels.
  - Les sessions enfants et les requêtes à usage auxiliaire restent bloquées.
  - Une autorisation unique est consommée lors de la transmission du flux même en cas d’échec, et la nouvelle tentative automatique est supprimée pour cet échec.
  - Les autorisations résident en mémoire sur l’hôte et sont effacées à la fermeture de la session, au changement de modèle, lors de la modification des paramètres concernés (politique ou fournisseur) ou au redémarrage de l’hôte.
- **Autorisations par session** — Liste les autorisations actives sur toutes les fenêtres et permet la révocation individuelle ou **Tout révoquer**.
- **Plafond partagé dès la prochaine période de pointe** — Limite à l’échelle du profil le nombre de transmissions de flux dérogatoires par période de pointe (matin ou après-midi, heure de Pékin ; `0` = illimité, défaut). Compte les appels, pas les jetons ni le coût. Les changements prennent effet à la période suivante. Une fois configuré, l’état est enregistré avec une somme de contrôle dans `<profile>/peak-guard/quota.json` (sans ID de session ni prompt) ; en cas d’erreur de stockage ou de recul de l’horloge, les dérogations sont suspendues tout en maintenant le blocage de base.

En cas de réponse perdue, le module vérifie l’état sans renvoyer la demande. Une autorisation unique absente peut déjà avoir servi. Si l’expiration diffère, l’autorisation temporaire reste incertaine. Vérifiez le modèle et l’expiration avant de renouveler l’autorisation.

## Configuration

Surchargez la politique de l’hôte dans le `cordis.patch.yml` du profil :

```yaml
- id: peak-guard
  name: '@0disoft/dsh-peak-guard'
  config:
    policy: { schema: 1, mode: observe } # observe | enforce
```

Le schéma rejette les anciennes clés `protectCalls`. Voir le [guide de migration](https://github.com/0disoft/dsh-peak-guard/blob/main/docs/migration.md) pour la conversion et le retour arrière.

## Développement

```sh
npm run check   # Vérification de types TypeScript
npm run build   # Valider les calendriers et générer dist/
npm test        # Exécuter check, build et la suite de tests Node
```

Les paquets précompilés de `dist/` sont versionnés avec les modifications source. Les calendriers de jours fériés se trouvent dans `data/holidays/<year>.json` et sont validés lors de `npm run build` (`scripts/calendar.mjs`).

## Licence

`UNLICENSED`
