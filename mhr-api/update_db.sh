#! /bin/sh
set -e

echo 'starting upgrade'
python manage.py db upgrade
echo 'upgrade completed'