FROM python:3.12-slim-bookworm AS development_build

USER root

ARG VCS_REF="missing"
ARG BUILD_DATE="missing"

LABEL org.label-schema.vcs-ref=${VCS_REF} \
      org.label-schema.build-date=${BUILD_DATE} \
      vendor="BCROS"

ENV PYTHONFAULTHANDLER=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONHASHSEED=random \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_DEFAULT_TIMEOUT=100 \
    PIP_ROOT_USER_ACTION=ignore \
    POETRY_VERSION=2.1.3 \
    POETRY_NO_INTERACTION=1 \
    POETRY_INSTALLER_MAX_WORKERS=1 \
    POETRY_VIRTUALENVS_IN_PROJECT=true \
    POETRY_CACHE_DIR='/var/cache/pypoetry'

SHELL ["/bin/bash", "-eo", "pipefail", "-c"]

# build tools only live in this stage. git is needed for the git-sourced deps
RUN apt-get update && apt-get upgrade -y \
    && apt-get install --no-install-recommends -y \
       build-essential \
       curl \
       git \
       libpq-dev \
    && python -m venv /opt/poetry \
    && /opt/poetry/bin/pip install "poetry==${POETRY_VERSION}" \
    && ln -s /opt/poetry/bin/poetry /usr/local/bin/poetry \
    && apt-get clean -y && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/app-root

COPY ./poetry.lock ./pyproject.toml /opt/app-root/

# some deps are git or sdist only, so they have to build from source.
# everything is pinned in poetry.lock
RUN --mount=type=cache,target="$POETRY_CACHE_DIR" \
    poetry install --only main --no-root --no-interaction --no-ansi # NOSONAR

# install the app itself too (some apps read their version from the package metadata)
COPY . /opt/app-root
RUN poetry install --only main --no-interaction --no-ansi # NOSONAR

# --- runtime: no compilers, no poetry, just the venv and the app ---
FROM python:3.12-slim-bookworm AS production_build

ARG VCS_REF="missing"
ARG BUILD_DATE="missing"

LABEL org.label-schema.vcs-ref=${VCS_REF} \
      org.label-schema.build-date=${BUILD_DATE} \
      vendor="BCROS"

ENV PYTHONFAULTHANDLER=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONHASHSEED=random \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8080 \
    PYTHONPATH=/opt/app-root/src \
    PATH="/opt/app-root/.venv/bin:$PATH"

RUN apt-get update && apt-get upgrade -y \
    && apt-get clean -y && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/app-root

RUN groupadd -g 1001 -r web \
    && useradd -d '/opt/app-root' -g web -l -r -u 1001 web \
    && chown web:web /opt/app-root

COPY --from=development_build --chown=web:web /opt/app-root /opt/app-root

USER web

CMD [ "./run.sh" ]

