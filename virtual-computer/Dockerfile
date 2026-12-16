FROM mcr.microsoft.com/playwright:v1.52.0-noble

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    xvfb \
    x11vnc \
    fluxbox \
    novnc \
    websockify \
    fonts-noto-core \
    fonts-arabeyes \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json ./
RUN npm install --omit=dev

COPY server.mjs start.sh ./
RUN chmod +x /app/start.sh && mkdir -p /data/chrome-profile /data/downloads

ENV DISPLAY=:99
ENV PORT=4100
ENV CHROME_PROFILE_DIR=/data/chrome-profile
ENV DOWNLOADS_DIR=/data/downloads

EXPOSE 4100

CMD ["bash", "/app/start.sh"]
