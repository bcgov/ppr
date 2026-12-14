#! /bin/sh
echo 'starting upgrade'
python manage.py db upgrade
echo 'upgrade completed'