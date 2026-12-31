# ==============================================================================
# Squirrel API — Hardened Production Dockerfile (FastAPI + SQLite)
# Runs strictly as non-root UID/GID 10001:10001.
# ==============================================================================

FROM python:3.12-slim AS builder

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /build

COPY requirements.txt .
RUN pip install --upgrade pip \
    && pip install --prefix=/install -r requirements.txt

# ------------------------------------------------------------------------------
# Runtime Stage
# ------------------------------------------------------------------------------
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    LOCAL_DB_PATH=/data/squirrel.sqlite \
    DATABASE_URL=sqlite:////data/squirrel.sqlite

# Create non-root user and pre-create writable SQLite volume mount point
RUN groupadd --gid 10001 squirrel \
    && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin squirrel \
    && mkdir -p /app /data \
    && chown -R 10001:10001 /app /data

COPY --from=builder /install /usr/local

WORKDIR /app
COPY --chown=10001:10001 src ./src

USER 10001:10001

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request, sys; r = urllib.request.urlopen('http://127.0.0.1:3000/health', timeout=3); sys.exit(0 if r.status == 200 else 1)"

CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "3000"]
