# 🚀 Deployment Guide

## Production Deployment Strategies

### Option 1: Docker on VPS

#### Prerequisites
- VPS with Ubuntu 20.04+
- Docker & Docker Compose installed
- Domain/IP address

#### Setup Steps

**1. Clone Repository**
```bash
git clone <your-repo-url>
cd bale-ayah-bot
```

**2. Configure Environment**
```bash
cp .env.example .env

# Edit with production values
nano .env
```

```env
TELEGRAM_BOT_TOKEN=YOUR_REAL_TOKEN
REDIS_HOST=redis
REDIS_PORT=6379
NODE_ENV=production
LOG_LEVEL=error
```

**3. Build & Deploy**
```bash
# Build image
docker build -t bale-ayah-bot:latest .

# Run with compose
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

**4. Verify**
```bash
# Check containers
docker ps

# View logs
docker logs bale-ayah-bot -f

# Test Redis
docker exec bale-ayah-redis redis-cli ping
```

#### Production Docker Compose

Create `docker-compose.prod.yml`:

```yaml
version: '3.8'

services:
  app:
    image: bale-ayah-bot:latest
    container_name: bale-ayah-bot-prod
    restart: always
    environment:
      - NODE_ENV=production
      - TELEGRAM_BOT_TOKEN=${TELEGRAM_BOT_TOKEN}
      - REDIS_HOST=redis
      - REDIS_PORT=6379
      - LOG_LEVEL=error
    depends_on:
      - redis
    networks:
      - bot-network
    healthcheck:
      test: ["CMD", "wget", "--quiet", "--tries=1", "--spider", "http://localhost:3000"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  redis:
    image: redis:7-alpine
    container_name: bale-ayah-redis-prod
    restart: always
    volumes:
      - redis_data:/data
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD}
    networks:
      - bot-network
    healthcheck:
      test: ["CMD", "redis-cli", "--raw", "incr", "ping"]
      interval: 10s
      timeout: 3s
      retries: 5

  # Optional: Nginx reverse proxy
  nginx:
    image: nginx:alpine
    container_name: bale-ayah-nginx
    restart: always
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - /etc/letsencrypt:/etc/letsencrypt:ro
    depends_on:
      - app
    networks:
      - bot-network

networks:
  bot-network:
    driver: bridge

volumes:
  redis_data:
```

### Option 2: Heroku Deployment

#### Prerequisites
- Heroku account
- Heroku CLI installed

#### Steps

**1. Create Heroku App**
```bash
heroku create your-ayah-bot
heroku addons:create heroku-redis:premium-0
```

**2. Configure Environment**
```bash
heroku config:set TELEGRAM_BOT_TOKEN=YOUR_TOKEN
heroku config:set NODE_ENV=production
heroku config:set LOG_LEVEL=error
```

**3. Create Procfile**
```
web: npm run build && npm run start:prod
release: echo "Deployment complete"
```

**4. Deploy**
```bash
git push heroku main

# View logs
heroku logs --tail

# Check status
heroku ps
```

### Option 3: AWS Deployment

#### Using ECS + RDS

**1. Push to ECR**
```bash
aws ecr create-repository --repository-name bale-ayah-bot

aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin \
  123456789.dkr.ecr.us-east-1.amazonaws.com

docker tag bale-ayah-bot:latest \
  123456789.dkr.ecr.us-east-1.amazonaws.com/bale-ayah-bot:latest

docker push \
  123456789.dkr.ecr.us-east-1.amazonaws.com/bale-ayah-bot:latest
```

**2. Create ECS Task Definition**
```json
{
  "family": "bale-ayah-bot",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "containerDefinitions": [
    {
      "name": "bale-ayah-bot",
      "image": "123456789.dkr.ecr.us-east-1.amazonaws.com/bale-ayah-bot:latest",
      "portMappings": [
        {
          "containerPort": 3000,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "NODE_ENV",
          "value": "production"
        },
        {
          "name": "REDIS_HOST",
          "value": "elasticache-redis.xxx.ng.0001.use1.cache.amazonaws.com"
        }
      ],
      "secrets": [
        {
          "name": "TELEGRAM_BOT_TOKEN",
          "valueFrom": "arn:aws:secretsmanager:us-east-1:xxx:secret:telegram-token"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/bale-ayah-bot",
          "awslogs-region": "us-east-1",
          "awslogs-stream-prefix": "ecs"
        }
      }
    }
  ]
}
```

**3. Create ECS Service**
```bash
aws ecs create-service \
  --cluster bale-cluster \
  --service-name bale-ayah-bot \
  --task-definition bale-ayah-bot:1 \
  --desired-count 1 \
  --launch-type FARGATE \
  --network-configuration \
    "awsvpcConfiguration={subnets=[subnet-xxx],securityGroups=[sg-xxx],assignPublicIp=ENABLED}"
```

### Option 4: DigitalOcean App Platform

**1. Create App Spec**

Create `app.yaml`:
```yaml
name: bale-ayah-bot
services:
- name: bale-ayah-bot
  github:
    repo: your-username/bale-ayah-bot
    branch: main
  build_command: npm install && npm run build
  run_command: npm run start:prod
  envs:
  - key: NODE_ENV
    value: production
  - key: TELEGRAM_BOT_TOKEN
    scope: RUN_AND_BUILD_TIME
    value: ${TELEGRAM_BOT_TOKEN}
  http_port: 3000

databases:
- name: bale-redis
  engine: REDIS
  version: "7"
  production: true
```

**2. Deploy**
```bash
doctl apps create --spec app.yaml
```

---

## Post-Deployment Checklist

### Configuration
- [ ] Environment variables set correctly
- [ ] Bot token valid and active
- [ ] Redis connection working
- [ ] Timezone set to Tehran (Asia/Tehran)

### Monitoring
- [ ] Health checks passing
- [ ] Logs accessible
- [ ] Error alerts configured
- [ ] Queue stats monitored

### Security
- [ ] HTTPS enabled (if applicable)
- [ ] Redis password set
- [ ] Environment variables encrypted
- [ ] Access logs enabled

### Backup & Recovery
- [ ] Redis backups scheduled
- [ ] User data recovery plan
- [ ] Disaster recovery plan

---

## Monitoring & Maintenance

### Health Check Endpoint

```typescript
// Add to main.ts or create controller
@Get('/health')
health() {
  return {
    status: 'healthy',
    timestamp: new Date(),
    uptime: process.uptime()
  };
}
```

### Key Metrics to Monitor

```bash
# CPU & Memory
docker stats bale-ayah-bot

# Redis Memory
redis-cli info memory

# Queue Status
redis-cli LLEN bull:ayah-queue:active
redis-cli LLEN bull:ayah-queue:failed
redis-cli LLEN bull:ayah-queue:delayed

# Error Logs
docker logs bale-ayah-bot | grep ERROR
```

### Automated Monitoring Setup

**1. Uptime Monitoring**
- Use: UptimeRobot, Pingdom, or Datadog
- Check `/health` endpoint every 5 minutes

**2. Error Tracking**
- Sentry: `npm install @sentry/node`
- LogRocket: `npm install logrocket`

**3. Performance Monitoring**
- NewRelic APM
- Datadog APM

---

## Scaling Strategy

### Vertical Scaling
```yaml
# Increase resources
cpu: 512    # from 256
memory: 1GB # from 512MB
```

### Horizontal Scaling
```bash
# Multiple instances with load balancer
app:
  image: bale-ayah-bot:latest
  deploy:
    replicas: 3  # 3 instances

# All share same Redis
redis:
  image: redis:7
```

### Database Scaling (Future)

When in-memory storage reaches limits:

```typescript
// Replace UserService with DB
const user = await db.users.findOne({ chatId });
const allUsers = await db.users.find({ /* active */ });
```

---

## Troubleshooting Deployment

### Bot Not Responding

```bash
# 1. Check container status
docker ps

# 2. View logs
docker logs bale-ayah-bot -f

# 3. Test bot token
curl -X GET https://api.telegram.org/botYOUR_TOKEN/getMe

# 4. Restart container
docker restart bale-ayah-bot
```

### Redis Connection Issues

```bash
# 1. Check Redis status
redis-cli ping

# 2. Check network
docker network ls
docker network inspect bot-network

# 3. Verify credentials
redis-cli -h redis -p 6379 -a password ping
```

### Queue Jobs Stuck

```bash
# 1. Check job counts
redis-cli LLEN bull:ayah-queue:active

# 2. View failed jobs
redis-cli LLEN bull:ayah-queue:failed

# 3. Clear failed queue (use with caution)
redis-cli DEL bull:ayah-queue:failed
```

### Memory Leaks

```bash
# Monitor memory over time
docker stats --no-stream bale-ayah-bot

# Check for issues
node --inspect=0.0.0.0 dist/main.js
# Chrome DevTools: chrome://inspect
```

---

## Rollback Plan

### Quick Rollback
```bash
# Stop current version
docker stop bale-ayah-bot

# Run previous version
docker run -d \
  --name bale-ayah-bot \
  --env-file .env \
  bale-ayah-bot:previous
```

### Backup & Restore Redis

```bash
# Backup
docker exec bale-ayah-redis redis-cli BGSAVE
docker cp bale-ayah-redis:/data/dump.rdb ./dump.rdb

# Restore
docker cp dump.rdb bale-ayah-redis:/data/
docker exec bale-ayah-redis redis-cli DEBUG OBJECT key
```

---

## Performance Optimization

### Production Tips

1. **Enable Compression**
   ```typescript
   app.use(compression());
   ```

2. **Cache Surahs**
   - Already implemented ✅
   - Saves API calls

3. **Batch Queue Processing**
   - Current: 1000ms delay
   - Adjust based on load

4. **Database Connection Pool**
   - Use when adding persistence
   - Pool size: CPU cores × 4

---

## Cost Estimation

### Monthly Infrastructure Costs

| Service | Small | Medium | Large |
|---------|-------|--------|-------|
| Compute | $5 | $20 | $100 |
| Redis | Free | $15 | $50 |
| Bandwidth | $1 | $5 | $20 |
| **Total** | **~$6** | **~$40** | **~$170** |

### Cost Optimization

- Use free tier (DigitalOcean, AWS)
- Shared Redis instance
- Reserved instances (annual discount)
- Auto-scaling based on load

---

## Disaster Recovery Plan

### Backup Strategy

```bash
# Daily backup script
#!/bin/bash
DATE=$(date +%Y%m%d)
docker exec bale-ayah-redis \
  redis-cli BGSAVE

docker cp bale-ayah-redis:/data/dump.rdb \
  ./backups/redis-$DATE.rdb

# Upload to S3
aws s3 cp ./backups/redis-$DATE.rdb \
  s3://my-backups/
```

### Recovery SLA

- **RTO** (Recovery Time Objective): 15 minutes
- **RPO** (Recovery Point Objective): 1 day

### Failover Strategy

1. Detect failure (health check fails)
2. Alert ops team
3. Restore from latest backup
4. Verify queue integrity
5. Resume operations

---

This deployment guide covers all major cloud platforms and ensures production-ready deployment.
