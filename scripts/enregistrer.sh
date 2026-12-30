#!/usr/bin/env bash
# Enregistre le travail d'un robot (workflow GitHub) SANS JAMAIS écraser un dépôt d'Emmanuelle (30/12/2026).
#
# À appeler juste après le `git commit` du robot (s'il n'y a rien à enregistrer, il ne fait rien).
#   bash scripts/enregistrer.sh                     → robots de mesure et de veille
#   REFAIRE="commande" AJOUTER="chemins" bash scripts/enregistrer.sh   → la publication
#
# La règle :
# - Les fichiers « partagés » sont ceux qu'Emmanuelle peut aussi déposer : iris/*.json et iris/*.xml (pas iris/donnees/),
#   redaction/propositions/, redaction/deja-proposes.json, redaction/CHARTE.md, config/, sonde/, tests/, .github/.
# - Si un dépôt a changé l'un d'eux pendant que le robot travaillait, LE DÉPÔT GAGNE :
#     · avec REFAIRE, le robot reprend la nouvelle version et refait son travail dessus (rien n'est perdu) ;
#     · sinon, le robot renonce à sa part sur ce fichier pour cette fois (il la refera au passage suivant).
# - Pour les fichiers que seuls les robots écrivent (mesures, veille…), on garde l'ancienne règle : en cas de
#   conflit entre deux robots, la version la plus récente l'emporte (-X theirs).
set -u
PARTAGES='^(iris/[^/]+\.(json|xml)$|redaction/propositions/|redaction/deja-proposes\.json$|redaction/CHARTE\.md$|config/|sonde/|tests/|\.github/)'
REFAIRE="${REFAIRE:-}"
AJOUTER="${AJOUTER:-}"
MESSAGE="$(git log -1 --format=%s 2>/dev/null)"

for essai in 1 2 3 4 5 6; do
  git fetch -q origin main || { sleep 5; continue; }
  [ -z "$(git log --format=%H origin/main..HEAD)" ] && exit 0          # rien à enregistrer
  base=$(git merge-base HEAD origin/main)
  communs=$(comm -12 <(git diff --name-only "$base" origin/main | grep -E "$PARTAGES" | sort -u) \
                     <(git diff --name-only "$base" HEAD | grep -E "$PARTAGES" | sort -u))
  if [ -n "$communs" ]; then
    if [ -n "$REFAIRE" ]; then
      echo "::warning::Un dépôt a changé $(echo $communs | tr '\n' ' ')pendant la publication : elle est refaite sur la nouvelle version."
      git reset -q --hard origin/main
      bash -c "$REFAIRE" || exit 1
      for c in $AJOUTER; do [ -e "$c" ] && git add -A -- "$c"; done
      git diff --cached --quiet && exit 0
      git commit -q -m "$MESSAGE"
      continue
    fi
    echo "::warning::Votre dépôt garde la main sur : $(echo $communs | tr '\n' ' '). Le robot y renonce pour cette fois."
    for f in $communs; do
      if git cat-file -e "$base:$f" 2>/dev/null; then git checkout -q "$base" -- "$f"; else git rm -q --cached --ignore-unmatch -- "$f"; rm -f -- "$f"; fi
    done
    git commit -q --amend --no-edit --allow-empty
    if git diff --quiet "$base" HEAD; then git reset -q --hard origin/main; exit 0; fi   # plus rien à lui
  fi
  if git rebase -q -X theirs origin/main; then
    git push -q origin HEAD:main && exit 0
  else
    git rebase --abort 2>/dev/null || true
  fi
  sleep $((essai * 6))
done
echo "::error::Impossible d'enregistrer après 6 essais."
exit 1
