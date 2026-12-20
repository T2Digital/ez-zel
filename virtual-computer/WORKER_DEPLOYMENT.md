# Dedicated Worker VPS Separation Guide (`t2os-virtual-computer`)

To isolate headless/headed Chrome, Playwright, and Google Flow video automation from the primary Coolify VPS (which hosts PostgreSQL, Redis, WhatsApp Baileys sessions, and `t2os-ez-zel`):

## 1. Minimum Worker VPS Spec
- **CPU/RAM**: 2 vCPU, 4 GB RAM, 40 GB NVMe SSD (Ubuntu 22.04/24.04)
- **Software**: Docker Engine + Compose plugin + Caddy (HTTPS reverse proxy to `vc.t2os.app`)

## 2. Deployment Steps on the Worker VPS
1. Copy `virtual-computer/` directory to `/opt/t2os-vc/`.
2. Create `.env` containing `VIRTUAL_COMPUTER_SECRET` (exact match with `t2os-ez-zel`) and `REDIS_URL` (private/TLS Redis endpoint).
3. Start the container:
   ```bash
   docker compose -f docker-compose.worker.yml up -d --build
   ```
4. Configure HTTPS reverse proxy for `vc.t2os.app` -> `http://127.0.0.1:3090`.

## 3. Cutover in Primary Coolify (`t2os-ez-zel`)
1. Update `VIRTUAL_COMPUTER_URL=https://vc.t2os.app` on `t2os-ez-zel`.
2. Verify `GET https://vc.t2os.app/health` returns `200`.
3. Sign in once to Google inside the new persistent `/data/chrome-profile` volume via Admin -> Virtual Computer.
4. Stop the old `t2os-virtual-computer` container on the primary VPS to reclaim ~1.5 GB RAM.
