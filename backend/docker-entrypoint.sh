#!/bin/sh
# Préparation au démarrage du conteneur API : migrations, table de cache, fichiers statiques.
set -e

python manage.py migrate --noinput
python manage.py createcachetable
python manage.py collectstatic --noinput --verbosity 0
python manage.py check --deploy --fail-level ERROR

exec "$@"
