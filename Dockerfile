FROM python:3.12-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY server/ /app/server/
RUN mkdir -p /app/storage

ENV TOVI_HOST=0.0.0.0
ENV TOVI_PORT=8852
ENV TOVI_STORAGE_DIR=/app/storage

EXPOSE 8852
CMD ["python3", "server/app.py"]
