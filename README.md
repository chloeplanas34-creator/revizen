# RéviZen

Organiseur de révisions : devoirs, fiches, flashcards, brevet/bac, **manuels papier**, séances et suggestions de révision, années scolaires, comptes en ligne.

Site : https://chloeplanas34-creator.github.io/revizen/

## Activer les comptes en ligne (Supabase) — une seule fois

Tant que `config.js` est vide, le site fonctionne comme avant (données dans le navigateur, sans compte).

1. Crée un projet gratuit sur https://supabase.com (connexion possible avec GitHub).
2. **SQL Editor → New query** : colle le contenu de `supabase-schema.sql` → **Run**. (Crée les tables et les règles de sécurité RLS : chaque élève ne voit que ses données.)
3. **Project Settings → API** : copie la **Project URL** et la clé **anon / publishable** dans `config.js`.
   ⚠️ Jamais la clé `service_role` / `secret`.
4. **Authentication → URL Configuration** : *Site URL* = `https://chloeplanas34-creator.github.io/revizen/` et ajoute la même adresse dans *Redirect URLs* (nécessaire pour les e-mails de confirmation et de mot de passe oublié).
5. (Conseillé) **Authentication → Providers → Email** : garde « Confirm email » activé, mot de passe minimum 8.
6. Commit + push de `config.js`.

Les anciennes données d'un appareil (localStorage) sont proposées à l'import à la première connexion ; elles ne sont retirées de l'appareil qu'après vérification du transfert (une copie de sécurité reste dans le navigateur).

## Fichiers
- `index.html` — l'appli d'origine (design et fonctions conservés)
- `revizen-plus.js` — comptes, synchro, migration
- `revizen-manuels.js` — manuels, séances, suggestions, années scolaires
- `supabase-schema.sql` — base + RLS · `config.js` — URL + clé publique
- `vendor/supabase.js` — client Supabase (copie locale) · `test/` — tests navigateur (faux serveur)
