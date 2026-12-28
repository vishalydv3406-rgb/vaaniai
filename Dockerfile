FROM python:3.12-slim
WORKDIR /srv
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg tesseract-ocr tesseract-ocr-hin tesseract-ocr-tam && rm -rf /var/lib/apt/lists/*
COPY apps/api/requirements.txt apps/api/
RUN pip install --no-cache-dir -r apps/api/requirements.txt
COPY apps/api apps/api
COPY ai ai
RUN useradd -m app && mkdir /state && chown app /state
USER app
ENV DATABASE_URL=sqlite:////state/vaani.db
CMD ["sh","-c","exec uvicorn apps.api.main:app --host 0.0.0.0 --port ${PORT:-8000} --ws-max-size 64000"]
